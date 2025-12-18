
import React, { useState } from 'react';
import { ghostClient } from '../api/GhostNodeClient';
import { useAuth } from '../context/AuthContext';
import { HardDrive, Upload, Download, Trash, RefreshCw, FileText, CheckCircle, XCircle } from 'lucide-react';

export const GhostDrive: React.FC = () => {
    const { authToken, isConnected } = useAuth();
    const [driveIdInput, setDriveIdInput] = useState("");
    const [currentDriveId, setCurrentDriveId] = useState<string | null>(null);
    const [driveStatus, setDriveStatus] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // File Upload State
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [uploadResult, setUploadResult] = useState<string | null>(null);

    const checkDriveStatus = async (id: string) => {
        if (!authToken) {
            setError("Authentication required to check status (Owner Only)");
            return;
        }
        setLoading(true);
        setError(null);
        setDriveStatus(null);
        try {
            const status = await ghostClient.driveGetStatus(id, authToken);
            setDriveStatus(status);
            setCurrentDriveId(id);
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Failed to get drive status");
        } finally {
            setLoading(false);
        }
    };

    const handleUpload = async () => {
        if (!selectedFile) return;
        setUploading(true);
        setError(null);
        setUploadResult(null);
        try {
            let res;
            if (authToken) {
                res = await ghostClient.driveUploadWithAuth(selectedFile, authToken);
            } else {
                // Try public upload if implemented, or warn
                // Based on plan, upload might need auth if protected.
                // We'll try without if not auth, but standard usually expects auth for quota.
                // If failed, we catch it.
                res = await ghostClient.driveUpload(selectedFile);
            }
            setUploadResult(res.driveId);
            setDriveIdInput(res.driveId);
            setCurrentDriveId(res.driveId);
            // Optionally check status immediately if we have auth
            if (authToken) {
                // Wait a sec for propagation?
                setTimeout(() => checkDriveStatus(res.driveId), 1000);
            }
        } catch (err: any) {
            setError(err.message || "Upload failed");
        } finally {
            setUploading(false);
        }
    };

    const handleDownload = async () => {
        if (!currentDriveId) return;
        try {
            const blob = await ghostClient.driveDownload(currentDriveId);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ghostdrive-${currentDriveId}.bin`; // We don't have filename in metadata yet
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        } catch (err: any) {
            setError(err.message || "Download failed");
        }
    };

    const handleDelete = async () => {
        if (!currentDriveId || !authToken) return;
        if (!confirm("Are you sure you want to delete this drive?")) return;

        try {
            await ghostClient.driveDelete(currentDriveId, authToken);
            setDriveStatus(null);
            setCurrentDriveId(null);
            setUploadResult(null);
            alert("Drive deleted successfully");
        } catch (err: any) {
            setError(err.message || "Delete failed");
        }
    };

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-8 animate-fade-in text-white">
            <h1 className="text-3xl font-bold flex items-center gap-3">
                <HardDrive className="w-10 h-10 text-purple-400" />
                GhostDrive
            </h1>

            {!isConnected && (
                <div className="bg-yellow-500/10 border border-yellow-500/30 p-4 rounded-lg text-yellow-200 text-sm">
                    Connect wallet to enable Owner actions (Status check, Delete). Public upload/download may be available depending on node config.
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Upload Section */}
                <div className="p-6 rounded-xl border border-gray-700 bg-gray-800/50 backdrop-blur-sm">
                    <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                        <Upload className="w-5 h-5" /> Upload File
                    </h2>

                    <div className="space-y-4">
                        <div className="border-2 border-dashed border-gray-600 rounded-lg p-6 text-center hover:border-purple-500 transition-colors bg-gray-900/30">
                            <input
                                type="file"
                                id="fileInput"
                                className="hidden"
                                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            />
                            <label htmlFor="fileInput" className="cursor-pointer flex flex-col items-center gap-2">
                                <FileText className="w-8 h-8 text-gray-400" />
                                <span className="text-gray-300">{selectedFile ? selectedFile.name : "Select a file"}</span>
                                <span className="text-xs text-gray-500">Max size depends on node config</span>
                            </label>
                        </div>

                        <button
                            onClick={handleUpload}
                            disabled={!selectedFile || uploading}
                            className={`w-full py-2 rounded-md font-medium transition-colors flex items-center justify-center gap-2 ${!selectedFile || uploading
                                    ? "bg-gray-700 text-gray-500 cursor-not-allowed"
                                    : "bg-purple-600 hover:bg-purple-500 text-white"
                                }`}
                        >
                            {uploading ? "Uploading..." : "Upload to GhostNet"}
                        </button>
                    </div>

                    {uploadResult && (
                        <div className="mt-4 p-3 bg-green-500/20 border border-green-500/30 rounded-md">
                            <h3 className="text-green-400 text-sm font-semibold flex items-center gap-2">
                                <CheckCircle className="w-4 h-4" /> Upload Successful
                            </h3>
                            <p className="mt-1 text-xs font-mono text-gray-300 break-all select-all">
                                {uploadResult}
                            </p>
                        </div>
                    )}
                </div>

                {/* Management Section */}
                <div className="p-6 rounded-xl border border-gray-700 bg-gray-800/50 backdrop-blur-sm">
                    <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                        <RefreshCw className="w-5 h-5" /> Drive Management
                    </h2>

                    <div className="flex gap-2 mb-4">
                        <input
                            type="text"
                            placeholder="Enter Drive ID..."
                            value={driveIdInput}
                            onChange={(e) => setDriveIdInput(e.target.value)}
                            className="flex-1 bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 font-mono"
                        />
                        <button
                            onClick={() => checkDriveStatus(driveIdInput)}
                            disabled={loading || !driveIdInput}
                            className="bg-gray-700 hover:bg-gray-600 text-white px-4 rounded-md transition-colors disabled:opacity-50"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                        </button>
                    </div>

                    {error && (
                        <div className="p-3 mb-4 bg-red-500/10 border border-red-500/30 rounded-md text-red-400 text-sm flex items-start gap-2">
                            <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {driveStatus && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-2 text-sm">
                                <div className="p-2 bg-gray-900/50 rounded border border-gray-800">
                                    <div className="text-gray-500 text-xs">Local Replicas</div>
                                    <div className="font-mono text-lg">{driveStatus.localPresent}</div>
                                </div>
                                <div className="p-2 bg-gray-900/50 rounded border border-gray-800">
                                    <div className="text-gray-500 text-xs">Remote Replicas</div>
                                    <div className="font-mono text-lg">{driveStatus.remotePresent}</div>
                                </div>
                                <div className="p-2 bg-gray-900/50 rounded border border-gray-800 col-span-2">
                                    <div className="text-gray-500 text-xs">Total Fragments</div>
                                    <div className="font-mono text-lg">{driveStatus.fragmentsTotal}</div>
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2 border-t border-gray-700">
                                <button
                                    onClick={handleDownload}
                                    className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2"
                                >
                                    <Download className="w-4 h-4" /> Download
                                </button>
                                {authToken && (
                                    <button
                                        onClick={handleDelete}
                                        className="bg-red-600/20 hover:bg-red-600/40 text-red-400 hover:text-red-200 px-3 rounded-md transition-colors"
                                        title="Delete Drive"
                                    >
                                        <Trash className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
