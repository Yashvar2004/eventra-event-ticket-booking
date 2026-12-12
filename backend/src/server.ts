import 'dotenv/config';
import { createDatabase } from './database.js';
import { createApp } from './app.js';
const db=createDatabase();
const port=Number(process.env.PORT??4000);
createApp(db).listen(port,()=>console.log(`Event Booking API listening on http://localhost:${port}`));
