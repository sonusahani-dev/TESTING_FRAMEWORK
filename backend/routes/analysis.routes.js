const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { AnalysisController } = require('../controllers');

const router = express.Router();

// Configure multer for ZIP uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '..', 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const allowedMimeTypes = ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'];

        if (allowedMimeTypes.includes(file.mimetype) || ext === '.zip') {
            cb(null, true);
        } else {
            console.log('File rejected by filter. Mime:', file.mimetype, 'Ext:', ext);
            cb(new Error('Only ZIP files are allowed'), false);
        }
    },
    limits: { fileSize: 2 * 1024 * 1024 * 1024 } // 2GB limit
});

/**
 * Analysis Routes
 * 
 * POST   /api/upload       - Upload ZIP and start analysis
 * GET    /api/status/:id   - Get analysis status
 * GET    /api/download/:id - Download report
 * GET    /api/jobs         - List all jobs
 * DELETE /api/jobs/:id     - Delete a job
 */

router.post('/upload', upload.single('codebase'), AnalysisController.upload);
router.get('/status/:jobId', AnalysisController.getStatus);
router.get('/download/:jobId', AnalysisController.downloadReport);
router.get('/jobs', AnalysisController.getAllJobs);
router.delete('/jobs/:jobId', AnalysisController.deleteJob);

module.exports = router;
