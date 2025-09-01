import net from "net";
import fs from "fs";
import path from "path";

// Output paths
const rawLogPath = path.join(import.meta.dir, "../output/tcp.logs");
const humanLogPath = path.join(import.meta.dir, "../output/tcp-human-read.logs");

// Ensure the output directory exists
fs.mkdirSync(path.dirname(rawLogPath), { recursive: true });

// Logger functions
function logRaw(data: Buffer) {
  fs.appendFileSync(rawLogPath, `${data.toString("hex")}\n`);
}

function logHuman(label: string, data: Buffer) {
  const timestamp = new Date().toISOString();
  const hex = data.toString("hex").match(/.{1,2}/g)?.join(" ") ?? "";
  const ascii = data
    .toString("ascii")
    .replace(/[^\x20-\x7E]/g, "."); // Replace non-printables with '.'
  const logEntry = `[${timestamp}] ${label}\nHEX   : ${hex}\nASCII : ${ascii}\n\n`;
  fs.appendFileSync(humanLogPath, logEntry);
}

// Configuration
const LOCAL_PORT = process.env.LISTEN_PORT || 3000; // Port to listen on
const REMOTE_HOST = process.env.TARGET_HOST; // or your scanner device IP
const REMOTE_PORT = Number(process.env.TARGET_PORT); // scanner device port

if (!REMOTE_HOST || !REMOTE_PORT) {
  console.error("Please set TARGET_HOST and TARGET_PORT environment variables.");
  process.exit(1);
}

const server = net.createServer((clientSocket) => {
  console.log("Client connected");

  const remoteSocket = net.connect(REMOTE_PORT, REMOTE_HOST, () => {
    console.log("Connected to remote device");
  });

  // HIP -> Scanner
  clientSocket.on("data", (data) => {
    logRaw(data);
    logHuman(">> From HIP", data);
    remoteSocket.write(data);
  });

  // Scanner -> HIP
  remoteSocket.on("data", (data) => {
    logRaw(data);
    logHuman("<< From Scanner", data);
    clientSocket.write(data);
  });

  clientSocket.on("close", () => {
    console.log("Client disconnected");
    remoteSocket.end();
  });

  remoteSocket.on("close", () => {
    console.log("Disconnected from remote device");
    clientSocket.end();
  });

  clientSocket.on("error", (err) => {
    console.error("Client socket error:", err);
  });

  remoteSocket.on("error", (err) => {
    console.error("Remote socket error:", err);
  });
});

server.listen(LOCAL_PORT, () => {
  console.log(`TCP proxy listening on localhost:${LOCAL_PORT}`);
});
