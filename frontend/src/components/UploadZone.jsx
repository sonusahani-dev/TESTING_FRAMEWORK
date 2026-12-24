import { useRef } from 'react';
import { motion } from 'framer-motion';
import { Upload, FileArchive, Loader2 } from 'lucide-react';
import { useFileUpload } from '../hooks';

/**
 * UploadZone Component
 * Drag-and-drop file upload area
 */
export function UploadZone({ file, onFileSelect, onUpload, isUploading }) {
    const fileInputRef = useRef(null);
    const { isDragging, error, handleDragOver, handleDragLeave, handleDrop, handleFileSelect } = useFileUpload();

    return (
        <motion.div
            className={`upload-zone ${isDragging ? 'drag-over' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, onFileSelect)}
            onClick={() => fileInputRef.current?.click()}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
        >
            <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => handleFileSelect(e, onFileSelect)}
                accept=".zip"
                style={{ display: 'none' }}
            />

            {error && (
                <motion.div 
                    className="error-message"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    {error}
                </motion.div>
            )}
            {file ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <FileArchive className="upload-icon" />
                    <h2>{file.name}</h2>
                    <p>{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                    <button
                        className="upload-btn"
                        onClick={(e) => { e.stopPropagation(); onUpload(); }}
                        disabled={isUploading}
                    >
                        {isUploading ? (
                            <><Loader2 className="spin" /> Uploading...</>
                        ) : (
                            <><Upload /> Start Analysis</>
                        )}
                    </button>
                </motion.div>
            ) : (
                <>
                    <Upload className="upload-icon" />
                    <h2>Drop your codebase ZIP here</h2>
                    <p>or click to browse files</p>
                    <button className="upload-btn">
                        <FileArchive /> Select ZIP File
                    </button>
                </>
            )}
        </motion.div>
    );
}
