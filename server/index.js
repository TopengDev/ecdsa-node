const express = require("express");
const app = express();
const cors = require("cors");
const port = 3042;
const secp = require("ethereum-cryptography/secp256k1");
const keccak = require("ethereum-cryptography/keccak");
const {
   toHex,
   utf8ToBytes,
   hexToBytes,
   bytesToHex,
} = require("ethereum-cryptography/utils");

function stableStringify(obj) {
   return JSON.stringify(obj, Object.keys(obj).sort());
}

function eip191Hash(messageBytes) {
   const prefix = utf8ToBytes(
      `\x19Ethereum Signed Message:\n${messageBytes.length}`,
   );
   const toHash = new Uint8Array(prefix.length + messageBytes.length);
   toHash.set(prefix, 0);
   toHash.set(messageBytes, prefix.length);
   return keccak.keccak256(toHash);
}

function generateKey() {
   const privateKey = secp.utils.randomPrivateKey();
   console.log("Private key: ", toHex(privateKey));
   const publicKey = secp.getPublicKey(privateKey);
   console.log("Public key: ", toHex(publicKey));

   return { privateKey, publicKey };
}

function convertAddress(publicKey) {
   let ethAddress = "";

   ethAddress = publicKey.slice(1);
   ethAddress = keccak.keccak256(ethAddress);
   ethAddress = ethAddress.slice(-20);
   ethAddress = `0x${toHex(ethAddress)}`;

   return ethAddress;
}

const balances = {};
const keyPairs = [];

for (let i = 0; i < 10; i++) {
   const newKeys = generateKey();
   const address = convertAddress(newKeys.publicKey);
   balances[address] = 100;
   keyPairs.push({ ...newKeys, address });
}

console.log({ balances });
console.log({ keyPairs });

app.use(cors());
app.use(express.json());

app.get("/balance/:address", (req, res) => {
   const { address } = req.params;
   const balance = balances[address] || 0;
   res.send({ balance });
});

app.post("/send", (req, res) => {
   const { tx, signature, recovery } = req.body;

   console.log({ tx, signature, recovery });

   const message = stableStringify(tx);
   const msgBytes = utf8ToBytes(message);
   const msgHash = eip191Hash(msgBytes);

   console.log({ message, msgBytes, msgHash });

   const sigBytes = hexToBytes(
      signature.startsWith("0x") ? signature.slice(2) : signature,
   );
   console.log({ sigBytes });
   const pubKey = secp.recoverPublicKey(msgHash, sigBytes, recovery);
   console.log({ pubKey });
   console.log({ pubKeyHex: toHex(pubKey) });
   const recoveredAddress = convertAddress(pubKey).toLowerCase();
   console.log({ recoveredAddress });
   const sender = (tx.sender || "").toLowerCase();
   console.log({ sender });
   if (recoveredAddress !== sender) {
      return res.status(401).send({ error: "Signature does not match sebder" });
   }

   const valid = secp.verify(sigBytes, msgHash, pubKey);
   if (!valid) {
      return res.status(400).send({ error: "Invalid signature" });
   }
   console.log({ valid });

   const recipient = (tx.recipient || "").toLowerCase();
   if (!recipient || recipient.length !== 42) {
      return res.status(400).send({ error: "Invalid recipient address" });
   }
   console.log({ recipient });

   setInitialBalance(sender);
   setInitialBalance(recipient);



   const {amount} =  tx
   if (balances[sender] < amount) {
      res.status(400).send({ message: "Not enough funds!" });
   } else {
      balances[sender] -= amount;
      balances[recipient] += amount;
      res.send({ balance: balances[sender] });
   }
});

app.listen(port, () => {
   console.log(`Listening on port ${port}!`);
});

function setInitialBalance(address) {
   if (!balances[address]) {
      balances[address] = 0;
   }
}
