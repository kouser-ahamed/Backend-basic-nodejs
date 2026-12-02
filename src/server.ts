import http from "node:http";
import { json } from "stream/consumers";

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    "content-type": "application/json",
  });
  res.end(JSON.stringify({ status: "success", message: "Hello Developer" }));
});
server.listen(5000, () => {
  console.log("Server is running......!");
});
