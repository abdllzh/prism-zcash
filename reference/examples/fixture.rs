// Public unified_address.json sample from zcash/zcash-test-vectors.
// Re-encode the public receivers under the testnet HRP. Never send to a test vector.
use zcash_address::unified::{Address, Encoding};
use zcash_protocol::consensus::NetworkType;

fn main() {
    let (_, address) = Address::decode("u1pg2aaph7jp8rpf6yhsza25722sg5fcn3vaca6ze27hqjw7jvvhhuxkpcg0ge9xh6drsgdkda8qjq5chpehkcpxf87rnjryjqwymdheptpvnljqqrjqzjwkc2ma6hcq666kgwfytxwac8eyex6ndgr6ezte66706e3vaqrd25dzvzkc69kw0jgywtd0cmq52q5lkw6uh7hyvzjse8ksx").unwrap();
    println!("{}", address.encode(&NetworkType::Test));
}
