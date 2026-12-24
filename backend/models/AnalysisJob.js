/**
 * Analysis Job Model
 * Represents the state of a code analysis job
 */
class AnalysisJob {
    constructor(id, extractPath, zipPath) {
        this.id = id;
        this.extractPath = extractPath;
        this.zipPath = zipPath;
        this.status = 'pending'; // pending, processing, completed, failed
        this.progress = 0;
        this.currentStep = 'Initializing...';
        this.results = null;
        this.reportPath = null;
        this.error = null;
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }

    updateProgress(progress, step) {
        this.progress = progress;
        this.currentStep = step;
        this.updatedAt = new Date();
    }

    setProcessing() {
        this.status = 'processing';
        this.updatedAt = new Date();
    }

    setCompleted(results, reportPath) {
        this.status = 'completed';
        this.progress = 100;
        this.currentStep = 'Analysis complete';
        this.results = results;
        this.reportPath = reportPath;
        this.updatedAt = new Date();
    }

    setFailed(error) {
        this.status = 'failed';
        this.error = error;
        this.updatedAt = new Date();
    }

    toJSON() {
        return {
            id: this.id,
            status: this.status,
            progress: this.progress,
            currentStep: this.currentStep,
            results: this.results,
            error: this.error,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }
}

module.exports = AnalysisJob;
