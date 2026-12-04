// Base44's preview serves host port 3000; the app's dev server listens on 8080.
// Forward 3000 -> 8080 so the preview keeps working after a sandbox revive.
import net from "node:net";

const TARGET_PORT = 8080;
const LISTEN_PORT = 3000;

net
  .createServer((client) => {
    const upstream = net.connect(TARGET_PORT, "127.0.0.1");
    client.pipe(upstream);
    upstream.pipe(client);
    const close = () => {
      client.destroy();
      upstream.destroy();
    };
    client.on("error", close);
    upstream.on("error", close);
  })
  .listen(LISTEN_PORT, "0.0.0.0");
