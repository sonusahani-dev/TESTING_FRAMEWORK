import { useState, useCallback } from 'react';

/**
 * Custom hook for drag-and-drop file handling
 */
export function useFileUpload(options = {}) {
    const {
        acceptedTypes = ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
        maxSize = 2 * 1024 * 1024 * 1024 // 2GB default (matching backend)
    } = options;

    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState(null);

    const validateFile = useCallback((file) => {
        setError(null);

        // Check file extension (more reliable than MIME type for ZIP files)
        const fileName = file.name.toLowerCase();
        const hasZipExtension = fileName.endsWith('.zip');
        
        // Check MIME type (browsers may not always set this correctly)
        const hasValidMimeType = !file.type || acceptedTypes.includes(file.type);

        // Accept file if it has .zip extension OR valid MIME type
        // This matches the backend validation logic
        if (!hasZipExtension && !hasValidMimeType) {
            setError('Only ZIP files are allowed');
            return false;
        }

        if (file.size > maxSize) {
            setError(`File size exceeds ${Math.round(maxSize / (1024 * 1024 * 1024))}GB limit`);
            return false;
        }

        return true;
    }, [acceptedTypes, maxSize]);

    const handleDragOver = useCallback((e) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e, onFileSelect) => {
        e.preventDefault();
        setIsDragging(false);

        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile && validateFile(droppedFile)) {
            onFileSelect(droppedFile);
        }
    }, [validateFile]);

    const handleFileSelect = useCallback((e, onFileSelect) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && validateFile(selectedFile)) {
            onFileSelect(selectedFile);
        }
    }, [validateFile]);

    return {
        isDragging,
        error,
        handleDragOver,
        handleDragLeave,
        handleDrop,
        handleFileSelect
    };
}
