"use client";

import React, { useState, useEffect } from "react";
import { Search, X, Calendar, Clock, FileText, FolderOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { databaseService, Patient, Study } from "../../lib/appwrite/database";

export default function DashboardPage() {
	const router = useRouter();
	const { user, isAuthenticated } = useAuth();
	const [recentPatients, setRecentPatients] = useState<Patient[]>([]);
	const [recentStudies, setRecentStudies] = useState<Study[]>([]);
	const [dashboardStats, setDashboardStats] = useState({
		totalPatients: 0,
		totalStudies: 0,
		pendingReports: 0,
	});
	const [searchTerm, setSearchTerm] = useState("");
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const loadDashboardData = async () => {
			if (!user || !isAuthenticated) return;

			try {
				setIsLoading(true);
				setError(null);

				const [stats, patients, studies] = await Promise.all([
					databaseService.getDashboardStats(user.$id),
					databaseService.listPatients(5, 0),
					databaseService.listStudies(5, 0),
				]);

				setDashboardStats({
					totalPatients: stats.totalPatients,
					totalStudies: stats.totalStudies,
					pendingReports: stats.pendingReports,
				});

				setRecentPatients(patients.documents);
				setRecentStudies(studies.documents);
			} catch (err) {
				console.error("Error loading dashboard data:", err);
				setError("Failed to load dashboard data. Please try again.");
			} finally {
				setIsLoading(false);
			}
		};

		loadDashboardData();
	}, [user, isAuthenticated]);

	const filteredPatients = recentPatients.filter((patient: Patient) =>
		patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
		(patient.allergies && patient.allergies.toLowerCase().includes(searchTerm.toLowerCase()))
	);

	const handlePatientClick = (patient: Patient) => {
			if (user && user.$id) {
				router.push(`/${user.$id}/file-folder/${patient.$id}/images`);
			} else {
				router.push(`/file-folder/${patient.$id}/images`);
			}
	};

	const handleViewAllPatients = () => {
		router.push(`/patient-record`);
	};

	return (
		<div className="p-6 space-y-6">
			<div className="flex justify-between items-center">
				<div>
					<h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
					<p className="text-muted-foreground">Welcome back! Here's your recent activity.</p>
				</div>
				<div className="flex items-center space-x-4">
										<button
												onClick={() => {
													if (user && user.$id) {
														router.push(`/${user.$id}/upload-study`);
													} else {
														router.push(`/upload-study`);
													}
												}}
						className="bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors"
					>
						Upload Study
					</button>
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
				<div className="bg-card p-6 rounded-lg border border-border">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-sm font-medium text-muted-foreground">Total Patients</p>
							<p className="text-2xl font-bold text-foreground">
								{isLoading ? "..." : dashboardStats.totalPatients}
							</p>
						</div>
						<div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
							<FileText className="w-6 h-6 text-primary" />
						</div>
					</div>
				</div>

				<div className="bg-card p-6 rounded-lg border border-border">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-sm font-medium text-muted-foreground">Total Studies</p>
							<p className="text-2xl font-bold text-foreground">
								{isLoading ? "..." : dashboardStats.totalStudies}
							</p>
						</div>
						<div className="w-12 h-12 bg-success/10 rounded-lg flex items-center justify-center">
							<Calendar className="w-6 h-6 text-success" />
						</div>
					</div>
				</div>

				<div className="bg-card p-6 rounded-lg border border-border">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-sm font-medium text-muted-foreground">Pending Reports</p>
							<p className="text-2xl font-bold text-foreground">
								{isLoading ? "..." : dashboardStats.pendingReports}
							</p>
						</div>
						<div className="w-12 h-12 bg-warning/10 rounded-lg flex items-center justify-center">
							<Clock className="w-6 h-6 text-warning" />
						</div>
					</div>
				</div>
			</div>

			<div className="bg-card rounded-lg border border-border">
				<div className="p-6 border-b border-border">
					<div className="flex justify-between items-center">
						<h2 className="text-xl font-semibold text-foreground">Recent Patients</h2>
						<button
							onClick={handleViewAllPatients}
							className="text-primary hover:text-primary/80 text-sm font-medium"
						>
							View all patients
						</button>
					</div>
				</div>

				<div className="p-6">
					<div className="relative mb-4">
						<Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
						<input
							type="text"
							placeholder="Search patients..."
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
							className="w-full pl-10 pr-4 py-2 bg-input border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
							disabled={isLoading}
						/>
						{searchTerm && (
							<button
								onClick={() => setSearchTerm("")}
								className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
							>
								<X className="w-4 h-4" />
							</button>
						)}
					</div>

					{isLoading && (
						<div className="flex items-center justify-center py-8">
							<div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full"></div>
							<span className="ml-2 text-muted-foreground">Loading patients...</span>
						</div>
					)}

					{error && (
						<div className="text-center py-8">
							<p className="text-destructive mb-2">{error}</p>
							<button
								onClick={() => window.location.reload()}
								className="text-primary hover:text-primary/80 text-sm font-medium"
							>
								Try again
							</button>
						</div>
					)}

					{!isLoading && !error && (
						<div className="space-y-2">
							{filteredPatients.length === 0 ? (
								<div className="text-center py-8">
									{recentPatients.length === 0 ? (
										<div>
											<p className="text-muted-foreground mb-2">No patients yet</p>
											<button
												onClick={() => router.push(`/patient-record`)}
												className="text-primary hover:text-primary/80 text-sm font-medium"
											>
												Add your first patient
											</button>
										</div>
									) : (
										<p className="text-muted-foreground">No patients match your search</p>
									)}
								</div>
							) : (
								filteredPatients.map((patient: Patient) => (
									<div
										key={patient.$id}
										onClick={() => handlePatientClick(patient)}
										className="flex items-center justify-between p-4 bg-muted/50 rounded-lg hover:bg-muted cursor-pointer transition-colors"
									>
										<div className="flex items-center space-x-4">
											<div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
												<FolderOpen className="w-5 h-5 text-primary" />
											</div>
										<div>
											<p className="font-medium text-foreground">{patient.name}</p>
											<p className="text-sm text-muted-foreground">
												{patient.gender}
											</p>
										</div>
										</div>
										<div className="text-right">
											<p className="text-sm text-foreground">{new Date(patient.$createdAt).toLocaleDateString()}</p>
											<p className="text-xs text-muted-foreground">
												{new Date(patient.$createdAt).toLocaleTimeString([], {
													hour: "2-digit",
													minute: "2-digit",
												})}
											</p>
										</div>
									</div>
								))
							)}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
