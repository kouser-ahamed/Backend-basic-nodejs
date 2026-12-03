import http, { IncomingMessage, ServerResponse } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

const PORT = 5000;
const DB_PATH = path.join(process.cwd(), "books.json");

// ---------- Types ----------
type Book = {
  id: number;
  title: string;
  author?: string;
  publisher: string;
  price: number;
};

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

// ---------- DB helpers ----------
async function readBooks(): Promise<Book[]> {
  const data = await fs.readFile(DB_PATH, { encoding: "utf-8" });
  return JSON.parse(data);
}

async function writeBooks(books: Book[]): Promise<void> {
  await fs.writeFile(DB_PATH, JSON.stringify(books, null, 2), {
    encoding: "utf-8",
  });
}

// ---------- Request / Response helpers ----------
function getRequestBody(req: IncomingMessage): Promise<any> {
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

function sendResponse(
  res: ServerResponse,
  statusCode: number,
  status: "success" | "error",
  message: string,
  data?: unknown,
): void {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ status, message, data }));
}

// ---------- Controllers ----------
// GET /books
const getBooks: Handler = async (_req, res) => {
  console.log("Book Route is called");
  const books = await readBooks();
  sendResponse(res, 200, "success", "Books fetched successfully", books);
};

// POST /books - create a new book
const createBook: Handler = async (req, res) => {
  const body = await getRequestBody(req);
  const books = await readBooks();

  const newBook: Book = {
    id: Date.now(),
    title: body.title,
    publisher: body.publisher,
    price: body.price,
  };

  books.push(newBook);
  await writeBooks(books);
  sendResponse(res, 201, "success", "Book created successfully", newBook);
};

// ---------- Routes ----------
const routes: Record<string, Handler> = {
  "GET /books": getBooks,
  "POST /books": createBook,
};

// ---------- Server ----------
const server = http.createServer(async (req, res) => {
  const handler = routes[`${req.method} ${req.url}`];

  if (!handler) {
    return sendResponse(res, 404, "error", "Route not found");
  }

  try {
    await handler(req, res);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server error";
    sendResponse(res, 500, "error", message);
  }
});

server.listen(PORT, () => {
  console.log("Server is running......!");
});
