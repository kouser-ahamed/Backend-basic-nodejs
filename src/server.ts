import http, { IncomingMessage, ServerResponse } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

const PORT = 5000;
const DB_PATH = path.join(process.cwd(), "books.json");

// ---------- Types ----------
interface Book {
  id: number;
  title: string;
  author?: string;
  publisher: string;
  price: number;
}

type Params = Record<string, string>;

type Handler = (
  req: IncomingMessage,
  res: ServerResponse,
  params: Params,
) => Promise<void>;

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
  res.end(JSON.stringify({ data, status, message }));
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

// PATCH /books/:id - update an existing book

const updateBook: Handler = async (req, res, params) => {
  const body = await getRequestBody(req);
  const books = await readBooks();

  const bookIndex = books.findIndex((book) => book.id === Number(params.id));
  if (bookIndex === -1) {
    return sendResponse(res, 404, "error", "Book not found");
  }

  const oldBook = books[bookIndex]!;
  const updatedBook: Book = {
    ...oldBook,
    title: body.title ?? oldBook.title,
    author: body.author ?? oldBook.author,
    publisher: body.publisher ?? oldBook.publisher,
    price: body.price ?? oldBook.price,
  };

  books[bookIndex] = updatedBook;
  await writeBooks(books);
  sendResponse(res, 200, "success", "Book updated successfully", updatedBook);
};

// DELETE /books/:id - delete a book
const deleteBook: Handler = async (_req, res, params) => {
  const books = await readBooks();

  const bookIndex = books.findIndex((book) => book.id === Number(params.id));
  if (bookIndex === -1) {
    return sendResponse(res, 404, "error", "Book not found");
  }

  const [deletedBook] = books.splice(bookIndex, 1);
  await writeBooks(books);
  sendResponse(res, 200, "success", "Book deleted successfully", deletedBook);
};

// ---------- Routes ----------
const routes: Record<string, Handler> = {
  "GET /books": getBooks,
  "POST /books": createBook,
  "PATCH /books/:id": updateBook,
  "DELETE /books/:id": deleteBook,
};

// Match "PATCH /books/1" with "PATCH /books/:id" and pull out { id: "1" }
function matchRoute(method = "", url = "") {
  const urlParts = url.split("?")[0]!.split("/");

  for (const [key, handler] of Object.entries(routes)) {
    const [routeMethod, routePath = ""] = key.split(" ");
    const routeParts = routePath.split("/");

    if (routeMethod !== method || routeParts.length !== urlParts.length) {
      continue;
    }

    const params: Params = {};
    const isMatch = routeParts.every((part, i) => {
      if (part.startsWith(":")) {
        params[part.slice(1)] = urlParts[i]!;
        return true;
      }
      return part === urlParts[i];
    });

    if (isMatch) {
      return { handler, params };
    }
  }

  return null;
}

// ---------- Server ----------
const server = http.createServer(async (req, res) => {
  const match = matchRoute(req.method, req.url);

  if (!match) {
    return sendResponse(res, 404, "error", "Route not found");
  }

  try {
    await match.handler(req, res, match.params);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server error";
    sendResponse(res, 500, "error", message);
  }
});

server.listen(PORT, () => {
  console.log("Server is running......!");
});
