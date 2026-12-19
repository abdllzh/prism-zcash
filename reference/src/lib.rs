//! Small synchronous WebAssembly adapter. No network, wallet, key or filesystem imports.
//! The caller writes at most 4096 UTF-8 bytes to the buffer returned by prepare.
//! evaluate returns the length of the response, read at output_ptr before the next call.
use std::cell::RefCell;
use zcash_address::ZcashAddress;
use zcash_protocol::PoolType;
use zip321::TransactionRequest;

thread_local! {
    static BUFFER: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn prepare(len: usize) -> *mut u8 {
    if len > 4096 { return std::ptr::null_mut(); }
    BUFFER.with(|cell| {
        let mut data = cell.borrow_mut();
        data.resize(len, 0);
        data.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn output_ptr() -> *const u8 {
    BUFFER.with(|cell| cell.borrow().as_ptr())
}

fn receivers(address: &ZcashAddress) -> u8 {
    u8::from(address.can_receive_as(PoolType::ORCHARD))
        | (u8::from(address.can_receive_as(PoolType::SAPLING)) << 1)
        | (u8::from(address.can_receive_as(PoolType::TRANSPARENT)) << 2)
        | (u8::from(address.can_receive_memo()) << 3)
}

// Variable length fields are prefixed with their byte length, including empty fields.
fn field(output: &mut Vec<u8>, data: &[u8]) {
    output.extend_from_slice(&(data.len() as u32).to_le_bytes());
    output.extend_from_slice(data);
}

fn parse(input: &str, address_only: bool) -> Option<Vec<u8>> {
    if address_only {
        let address = ZcashAddress::try_from_encoded(input).ok()?;
        if address.encode() != input { return None; }
        return Some(vec![receivers(&address)]);
    }
    let request = TransactionRequest::from_uri(input).ok()?;
    let mut output = Vec::new();
    output.extend_from_slice(&(request.payments().len() as u32).to_le_bytes());
    for (index, payment) in request.payments() {
        output.extend_from_slice(&(*index as u32).to_le_bytes());
        let units = payment.amount().map(u64::from).unwrap_or(u64::MAX);
        output.extend_from_slice(&units.to_le_bytes());
        output.push(receivers(payment.recipient_address()));
        field(&mut output, payment.recipient_address().encode().as_bytes());
        field(&mut output, payment.memo().map(|m| m.as_slice()).unwrap_or_default());
        field(&mut output, payment.label().map(|s| s.as_bytes()).unwrap_or_default());
        field(&mut output, payment.message().map(|s| s.as_bytes()).unwrap_or_default());
    }
    Some(output)
}

#[no_mangle]
pub extern "C" fn evaluate(address_only: u32) -> usize {
    BUFFER.with(|cell| {
        let mut buf = cell.borrow_mut();
        let result = std::str::from_utf8(&buf).ok().and_then(|s| parse(s, address_only != 0));
        *buf = result.unwrap_or_default();
        buf.len()
    })
}
