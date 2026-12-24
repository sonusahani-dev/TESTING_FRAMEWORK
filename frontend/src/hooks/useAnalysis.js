import { useState, useRef, useCallback, useEffect } from 'react';
import { apiService } from '../services';

/**
 * Custom hook for managing analysis operations
 */
export function useAnalysis() {
    const [file, setFile] = useState(null);
    const [jobId, setJobId] = useState(null);
    const [status, setStatus] = useState('idle'); // idle, uploading, processing, completed, failed
    const [progress, setProgress] = useState(0);
    const [currentStep, setCurrentStep] = useState('');
    const [results, setResults] = useState(null);
    const [error, setError] = useState(null);
    const pollIntervalRef = useRef(null);

    // Poll for status updates
    const pollStatus = useCallback(async (id) => {
        try {
            const data = await apiService.getStatus(id);

            setProgress(data.progress);
            setCurrentStep(data.currentStep);

            if (data.status === 'completed') {
                setStatus('completed');
                setResults(data.results);
                clearInterval(pollIntervalRef.current);
            } else if (data.status === 'failed') {
                setStatus('failed');
                setError(data.error);
                clearInterval(pollIntervalRef.current);
            }
        } catch (err) {
            console.error('Status poll error:', err);
            setError(err.message);
        }
    }, []);

    // Start analysis
    const startAnalysis = useCallback(async () => {
        if (!file) return;

        setStatus('uploading');
        setProgress(0);
        setError(null);

        try {
            const response = await apiService.uploadFile(file, (percent) => {
                setProgress(percent);
            });

            setJobId(response.jobId);
            setStatus('processing');
            setProgress(0);

            // Start polling for status
            pollIntervalRef.current = setInterval(() => pollStatus(response.jobId), 1000);
        } catch (err) {
            console.error('Upload error:', err);
            setStatus('failed');
            setError(err.message);
        }
    }, [file, pollStatus]);

    // Download report
    const downloadReport = useCallback(() => {
        if (jobId) {
            window.open(apiService.getDownloadUrl(jobId), '_blank');
        }
    }, [jobId]);

    // Reset state
    const reset = useCallback(() => {
        if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
        }
        setFile(null);
        setJobId(null);
        setStatus('idle');
        setProgress(0);
        setCurrentStep('');
        setResults(null);
        setError(null);
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
            }
        };
    }, []);

    return {
        // State
        file,
        jobId,
        status,
        progress,
        currentStep,
        results,
        error,

        // Actions
        setFile,
        startAnalysis,
        downloadReport,
        reset
    };
}
