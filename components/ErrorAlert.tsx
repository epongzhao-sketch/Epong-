import React from 'react';

// A simple X icon component, kept local to the alert for encapsulation.
const XIcon: React.FC<{className?: string}> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-5 w-5"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
);

interface ErrorAlertProps {
  message: string | null;
  onDismiss: () => void;
}

const ErrorAlert: React.FC<ErrorAlertProps> = ({ message, onDismiss }) => {
  if (!message) return null;

  return (
    <div className="mt-4 flex items-center justify-between p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400" role="alert">
      <p className="text-sm">{message}</p>
      <button onClick={onDismiss} className="p-1 rounded-full hover:bg-red-500/20 transition-colors" aria-label="Dismiss error">
        <XIcon className="h-4 w-4" />
      </button>
    </div>
  );
};

export default ErrorAlert;
