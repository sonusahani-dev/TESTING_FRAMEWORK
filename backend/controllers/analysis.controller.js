const path = require('path');
const fs = require('fs');
const AdmZip = require('adm-zip');
const unzipper = require('unzipper');
const { AnalysisJob } = require('../models');
const runnerService = require('../services/runner.service');
const reportService = require('../services/report.service');

// In-memory job store (can be replaced with database)
const jobStore = new Map();

/**
 * Analysis Controller
 * Handles all analysis-related HTTP requests
 */
const AnalysisController = {
    /**
     * Upload and start analysis
     * POST /api/upload
     */
    async upload(req, res) {
        try {
            console.log('Upload request received');
            if (!req.file) {
                console.log('No file in request');
                return res.status(400).json({
                    success: false,
                    error: 'No ZIP file uploaded'
                });
            }

            console.log('File received:', req.file.originalname, 'Size:', req.file.size);
            const jobId = Date.now().toString();
            const zipPath = req.file.path;
            const extractPath = path.join(__dirname, '..', 'extracted', jobId);
            console.log('Job ID:', jobId, 'Extract Path:', extractPath);

            // Create job model
            const job = new AnalysisJob(jobId, extractPath, zipPath);
            job.setProcessing();
            jobStore.set(jobId, job);

            res.json({
                success: true,
                jobId,
                message: 'Upload successful, analysis started'
            });

            // Run analysis (including extraction) in background
            AnalysisController.runAnalysisBackground(job);
        } catch (error) {
            console.error('Upload error:', error);
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    },

    /**
     * Run analysis in background
     */
    async runAnalysisBackground(job) {
        try {
            const updateProgress = (progress, step) => {
                job.updateProgress(progress, step);
            };

            // Step 0: Extract ZIP using streaming (efficient for large files)
            updateProgress(0, 'Extracting codebase...');
            console.log(`Extracting ZIP for job ${job.id} to ${job.extractPath} using unzipper...`);

            if (!fs.existsSync(job.extractPath)) {
                fs.mkdirSync(job.extractPath, { recursive: true });
            }

            // Using unzipper for streaming extraction
            const directory = await unzipper.Open.file(job.zipPath);
            console.log(`ZIP contains ${directory.files.length} files. Starting streaming extraction...`);

            await directory.extract({ path: job.extractPath });
            console.log(`Extraction complete for job ${job.id}`);

            const results = await runnerService.runAllAnalysis(job.extractPath, updateProgress);
            const reportPath = await reportService.generateExcelReport(results, job.id);

            // Clean up extracted files after successful report generation
            try {
                if (fs.existsSync(job.extractPath)) {
                    console.log(`Cleaning up extracted files for job ${job.id} from ${job.extractPath}`);
                    fs.rmSync(job.extractPath, { recursive: true, force: true });
                    console.log(`Successfully deleted extracted files for job ${job.id}`);
                }
            } catch (cleanupError) {
                console.error(`Warning: Failed to clean up extracted files for job ${job.id}:`, cleanupError.message);
                // Don't fail the job if cleanup fails - report is already generated
            }

            job.setCompleted(results, reportPath);
        } catch (error) {
            job.setFailed(error.message);
            console.error('Analysis error:', error);
        }
    },

    /**
     * Get analysis status
     * GET /api/status/:jobId
     */
    async getStatus(req, res) {
        const { jobId } = req.params;
        const job = jobStore.get(jobId);

        if (!job) {
            return res.status(404).json({
                success: false,
                error: 'Job not found'
            });
        }

        res.json({
            success: true,
            ...job.toJSON()
        });
    },

    /**
     * Download report
     * GET /api/download/:jobId
     */
    async downloadReport(req, res) {
        const { jobId } = req.params;
        const job = jobStore.get(jobId);

        if (!job || !job.reportPath) {
            return res.status(404).json({
                success: false,
                error: 'Report not found'
            });
        }

        res.download(job.reportPath, `aegis-report-${jobId}.xlsx`);
    },

    /**
     * Get all jobs (for dashboard)
     * GET /api/jobs
     */
    async getAllJobs(req, res) {
        const jobs = Array.from(jobStore.values()).map(job => job.toJSON());
        res.json({
            success: true,
            jobs
        });
    },

    /**
     * Delete a job
     * DELETE /api/jobs/:jobId
     */
    async deleteJob(req, res) {
        const { jobId } = req.params;
        const job = jobStore.get(jobId);

        if (!job) {
            return res.status(404).json({
                success: false,
                error: 'Job not found'
            });
        }

        // Clean up files
        try {
            if (fs.existsSync(job.extractPath)) {
                fs.rmSync(job.extractPath, { recursive: true });
            }
            if (fs.existsSync(job.zipPath)) {
                fs.unlinkSync(job.zipPath);
            }
            if (job.reportPath && fs.existsSync(job.reportPath)) {
                fs.unlinkSync(job.reportPath);
            }
        } catch (err) {
            console.error('Cleanup error:', err);
        }

        jobStore.delete(jobId);

        res.json({
            success: true,
            message: 'Job deleted successfully'
        });
    }
};

module.exports = AnalysisController;
