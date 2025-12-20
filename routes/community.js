const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db');



const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../diseños'));
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '-'));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|webp/;
        const list = filetypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = filetypes.test(file.mimetype);
        if (mimetype && list) {
            return cb(null, true);
        } else {
            cb('Error: Only images are allowed!');
        }
    }
});

router.post('/upload', upload.single('image'), async (req, res) => {
    try {
        const { userId, title, description } = req.body;
        const file = req.file;

        if (!userId || !title || !file) {
            return res.status(400).json({ message: 'Todos los campos son obligatorios' });
        }

        const imageUrl = '/diseños/' + file.filename;

        const [result] = await db.query(
            'INSERT INTO Diseños_Comunidad (id_usuario, titulo, descripcion, imagen_url) VALUES (?, ?, ?, ?)',
            [userId, title, description, imageUrl]
        );

        const [users] = await db.query('SELECT nombre_completo FROM Usuarios WHERE id = ?', [userId]);
        const authorName = users.length > 0 ? users[0].nombre_completo : 'Usuario';

        const newDesign = {
            id: result.insertId,
            user: authorName,
            title: title,
            image: imageUrl,
            votes: 0
        };

        res.status(201).json({ message: 'Diseño subido correctamente', design: newDesign });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al subir diseño' });
    }
});

router.get('/designs', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT d.id, d.titulo, d.imagen_url, d.votos, u.nombre_completo as user 
            FROM Diseños_Comunidad d
            JOIN Usuarios u ON d.id_usuario = u.id
            ORDER BY d.creado_en DESC
        `);

        const designs = rows.map(row => ({
            id: row.id,
            user: row.user,
            title: row.titulo,
            image: row.imagen_url,
            votes: row.votos
        }));

        res.json(designs);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al obtener diseños' });
    }
});

router.post('/designs/:id/vote', async (req, res) => {
    try {
        const designId = req.params.id;
        const { userId } = req.body || {};

        if (!userId) {
            return res.status(400).json({ message: 'userId es requerido para votar' });
        }

        await db.query(
            'INSERT INTO Disenio_Votos (id_diseno, id_usuario) VALUES (?, ?)',
            [designId, userId]
        );

        const [updateResult] = await db.query(
            'UPDATE Diseños_Comunidad SET votos = votos + 1 WHERE id = ?',
            [designId]
        );

        if (updateResult.affectedRows === 0) {
            return res.status(404).json({ message: 'Diseño no encontrado' });
        }

        const [rows] = await db.query(
            'SELECT votos FROM Diseños_Comunidad WHERE id = ?',
            [designId]
        );

        res.json({ id: Number(designId), votes: rows[0].votos });
    } catch (error) {
        if (error && error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Ya has votado este diseño' });
        }
        console.error(error);
        res.status(500).json({ message: 'Error al registrar voto' });
    }
});

module.exports = router;
