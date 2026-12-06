import { createApp } from "./app.js";
import { initializeDatabase } from "./db/database.js";

const database = initializeDatabase();
const app = createApp(database);
const port = Number(process.env.PORT ?? 3000);

app.listen(port, () => {
  console.log(`Wallet API listening on port ${port}`);
});
