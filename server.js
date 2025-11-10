// Load environment variables from .env file
require('dotenv').config(); 
const express = require('express');
const mysql = require('mysql2/promise'); // Using the promise-based version
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware setup
app.use(express.json()); 

// --- Database Connection Pool ---
let dbPool;

async function initializeDatabase() {
    try {
        // Create a connection pool for efficient handling of concurrent requests
        dbPool = mysql.createPool({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });
        
        // Test connection
        await dbPool.getConnection();
        console.log('✅ MySQL connected successfully!');

        // Create the 'todos' table if it doesn't exist
        const createTableQuery = `
            CREATE TABLE IF NOT EXISTS todos (
                id INT AUTO_INCREMENT PRIMARY KEY,
                text VARCHAR(255) NOT NULL,
                completed BOOLEAN DEFAULT FALSE,
                createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `;
        await dbPool.execute(createTableQuery);
        console.log('✅ "todos" table ensured.');

    } catch (err) {
        console.error('❌ Database initialization error:', err);
        process.exit(1); // Exit the application if DB connection fails
    }
}

// Initialize the database before starting the server
initializeDatabase();


// --- API Routes (The CRUD Operations using SQL) ---

// 1. CREATE: Add a new To-Do item
app.post('/api/todos', async (req, res) => {
    const { text } = req.body;
    if (!text) {
        return res.status(400).json({ message: 'Text field is required' });
    }
    const query = 'INSERT INTO todos (text) VALUES (?)';
    try {
        const [result] = await dbPool.execute(query, [text]);
        // Return the newly created item (you might need to fetch it or construct the object)
        res.status(201).json({ id: result.insertId, text, completed: false, createdAt: new Date() });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// 2. READ: Get all To-Do items
app.get('/api/todos', async (req, res) => {
    // Note: ORDER BY ensures new tasks appear first
    const query = 'SELECT * FROM todos ORDER BY createdAt DESC';
    try {
        const [rows] = await dbPool.execute(query);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// 3. UPDATE: Toggle an item's completed status
app.patch('/api/todos/:id', async (req, res) => {
    const todoId = req.params.id;
    const { completed } = req.body;

    if (typeof completed !== 'boolean') {
        return res.status(400).json({ message: 'A boolean value for completed is required' });
    }
    
    const query = 'UPDATE todos SET completed = ? WHERE id = ?';
    try {
        const [result] = await dbPool.execute(query, [completed, todoId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Todo not found' });
        }
        res.json({ id: todoId, completed }); // Respond with the updated status
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// 4. DELETE: Remove a To-Do item
app.delete('/api/todos/:id', async (req, res) => {
    const todoId = req.params.id;
    const query = 'DELETE FROM todos WHERE id = ?';
    try {
        const [result] = await dbPool.execute(query, [todoId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Todo not found' });
        }
        res.json({ message: 'Todo deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});


// --- Start the Server ---
app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});