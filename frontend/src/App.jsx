import { AnimatePresence } from 'framer-motion';
import { useAnalysis } from './hooks';
import {
  Header,
  UploadZone,
  ProgressCard,
  ResultsSection,
  ErrorCard
} from './components';
import './App.css';

/**
 * App Component (View/Controller)
 * Main application component orchestrating the analysis workflow
 */
function App() {
  const {
    file,
    status,
    progress,
    currentStep,
    results,
    error,
    setFile,
    startAnalysis,
    downloadReport,
    reset
  } = useAnalysis();

  return (
    <div className="app-container">
      <Header />

      {/* Upload Zone - shown when idle or uploading */}
      {(status === 'idle' || status === 'uploading') && (
        <UploadZone
          file={file}
          onFileSelect={setFile}
          onUpload={startAnalysis}
          isUploading={status === 'uploading'}
        />
      )}

      {/* Progress Card - shown during processing */}
      <AnimatePresence>
        {status === 'processing' && (
          <ProgressCard
            progress={progress}
            currentStep={currentStep}
          />
        )}
      </AnimatePresence>

      {/* Results Section - shown when completed */}
      <AnimatePresence>
        {status === 'completed' && results && (
          <ResultsSection
            results={results}
            onDownload={downloadReport}
            onReset={reset}
          />
        )}
      </AnimatePresence>

      {/* Error Card - shown on failure */}
      {status === 'failed' && (
        <ErrorCard
          error={error}
          onRetry={reset}
        />
      )}
    </div>
  );
}

export default App;
