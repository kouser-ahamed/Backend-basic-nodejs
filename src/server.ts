import http, { IncomingMessage } from "node:http";
import { json } from "stream/consumers";
import fs from "node:fs/promises";
import path from "node:path";

const DB_PATH = path.join(process.cwd(), "books.json");

async function readBooks(): Promise<any[]> {
  const data = await fs.readFile(DB_PATH, { encoding: "utf-8" });
  return JSON.parse(data);
}

async function writeBooks(books: any[]): Promise<void> {
  await fs.writeFile(DB_PATH, JSON.stringify(books, null, 2), {
    encoding: "utf-8",
  });
}

function getRequestBody(req: IncomingMessage): Promise<any>{

  return new Promise((resolve, reject) => {
   let body = "";
    req.on("data", (chunk: Buffer) => {
      body += chunk.toString();
    });

    req.on("end", () => {
      console.log("Received Body: ", body);
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(new Error("Invalid JSON"));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const parsedData = await readBooks();
  // console.log(" Data: ", data);

  // GET /books
  if (req.method === "GET" && req.url === "/books") {
    console.log("Book Route is called");
    res.end(
      JSON.stringify({
        data: parsedData,
        status: "success",
        message: "Books fetched successfully",
      }),
    );
  }
  // create a new book
    // create a new book
  if (req.method === "POST" && req.url === "/books") {
    const body = await getRequestBody(req);
    parsedData.push({
      id: Date.now(),
      title: body.title,
      publisher: body.publisher,
      price: body.price,
    });
    await writeBooks(parsedData);
    res.end(
      JSON.stringify({
        data: parsedData,
        status: "success",
        message: "Book created successfully",
      }),
    );
  }
});
server.listen(5000, () => {
  console.log("Server is running......!");
});
