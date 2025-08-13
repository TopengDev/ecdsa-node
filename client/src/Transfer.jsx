import { useState } from "react";
import server from "./server";
import * as secp from "ethereum-cryptography/secp256k1";
import { keccak256 } from "ethereum-cryptography/keccak";
import {
  utf8ToBytes,
  hexToBytes,
  bytesToHex,
} from "ethereum-cryptography/utils";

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
  return keccak256(toHash);
}

async function signTx(privateKeyHex, txData) {
  const message = stableStringify(txData);
  const msgBytes = utf8ToBytes(message);
  const msgHash = eip191Hash(msgBytes);

  const priv = privateKeyHex.startsWith("0x")
    ? privateKeyHex.slice(2)
    : privateKeyHex;

  const privBytes = hexToBytes(priv);

  const [sig, recovery] = await secp.sign(msgHash, privBytes, {
    recovered: true,
    der: false,
  });

  return {
    tx: txData,
    signature: bytesToHex(sig),
    recovery,
  };
}

function Transfer({ address, setBalance }) {
  const [sendAmount, setSendAmount] = useState("");
  const [recipient, setRecipient] = useState("");

  const setValue = (setter) => (evt) => setter(evt.target.value);

  async function transfer(evt) {
    evt.preventDefault();

    const tx = {
      sender: walletAddress,
      amount: parseInt(sendAmount),
      recipient,
    };

    const signed = await signTx(walletPrivKey, tx);
    console.log({ signed });

    try {
      const {
        data: { balance },
      } = await server.post(`send`, signed);
      setBalance(balance);
    } catch (ex) {
      alert(ex.response.data.message || ex.response.data.error);
    }
  }

  const [isInputtingWallet, setIsInputtingWallet] = useState(false);

  const [walletAddress, setWalletAddress] = useState("");
  const [walletPrivKey, setWalletPrivKey] = useState("");

  return (
    <form className="container transfer" onSubmit={transfer}>
      {isInputtingWallet ? (
        <>
          <h1>Enter Your Wallet Info</h1>
          <label>
            Your Wallet Address
            <input
              placeholder="Enter your wallet's address"
              value={walletAddress}
              onChange={setValue(setWalletAddress)}
            ></input>
          </label>
          <label>
            Private Key
            <input
              placeholder="Enter your wallet's private key"
              value={walletPrivKey}
              onChange={setValue(setWalletPrivKey)}
            ></input>
          </label>

          <button onClick={() => setIsInputtingWallet(!isInputtingWallet)}>
            Save wallet
          </button>
        </>
      ) : (
        <button onClick={() => setIsInputtingWallet(!isInputtingWallet)}>
          Set your wallet
        </button>
      )}

      <h1>Send Transaction</h1>
      <label>
        Send Amount
        <input
          placeholder="1, 2, 3..."
          value={sendAmount}
          onChange={setValue(setSendAmount)}
        ></input>
      </label>

      <label>
        Recipient
        <input
          placeholder="Type an address, for example: 0x2"
          value={recipient}
          onChange={setValue(setRecipient)}
        ></input>
      </label>

      <input type="submit" className="button" value="Transfer" />
    </form>
  );
}

export default Transfer;
