import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Global Axios Configuration
const axiosInstance = axios.create({
    baseURL: API_BASE,
    timeout: 30 * 60 * 1000
});

// Interceptor for security logging (optional but good for tracking)
axiosInstance.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 429) {
            console.error('Rate limit reached. Slow down!');
        }
        return Promise.reject(error);
    }
);

/**
 * API Service
 * Handles all HTTP communication with the backend
 */
const apiService = {
    /**
     * Upload a ZIP file for analysis
     * @param {File} file - The ZIP file to upload
     * @param {Function} onProgress - Progress callback
     * @returns {Promise<{jobId: string}>}
     */
    async uploadFile(file, onProgress) {
        const formData = new FormData();
        formData.append('codebase', file);

        const response = await axios.post(`${API_BASE}/api/upload`, formData, {
            timeout: 30 * 60 * 1000, // 30 minutes timeout for large files
            onUploadProgress: (progressEvent) => {
                if (onProgress && progressEvent.total) {
                    const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    onProgress(percent);
                }
            }
        });

        return response.data;
    },

    /**
     * Get analysis status
     * @param {string} jobId - The job ID
     * @returns {Promise<Object>}
     */
    async getStatus(jobId) {
        const response = await axios.get(`${API_BASE}/api/status/${jobId}`);
        return response.data;
    },

    /**
     * Get all jobs
     * @returns {Promise<Object>}
     */
    async getAllJobs() {
        const response = await axios.get(`${API_BASE}/api/jobs`);
        return response.data;
    },

    /**
     * Delete a job
     * @param {string} jobId - The job ID to delete
     * @returns {Promise<Object>}
     */
    async deleteJob(jobId) {
        const response = await axios.delete(`${API_BASE}/api/jobs/${jobId}`);
        return response.data;
    },

    /**
     * Get download URL for report
     * @param {string} jobId - The job ID
     * @returns {string}
     */
    getDownloadUrl(jobId) {
        return `${API_BASE}/api/download/${jobId}`;
    },

    /**
     * Get system health
     * @returns {Promise<Object>}
     */
    async getHealth() {
        const response = await axios.get(`${API_BASE}/api/health`);
        return response.data;
    },

    /**
     * Get system info
     * @returns {Promise<Object>}
     */
    async getInfo() {
        const response = await axios.get(`${API_BASE}/api/info`);
        return response.data;
    }
};

export default apiService;
