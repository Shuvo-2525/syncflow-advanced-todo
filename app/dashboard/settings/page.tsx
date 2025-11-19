"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import {
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch
} from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Loader2, Save, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

export default function SettingsPage() {
  const { user, userProfile, loading } = useAuth();
  const router = useRouter();
  
  const [companyName, setCompanyName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // --- PROTECT ROUTE ---
  useEffect(() => {
    if (!loading && userProfile?.role !== "company_admin") {
      router.push("/dashboard");
    }
  }, [userProfile, loading, router]);

  // --- FETCH DATA ---
  useEffect(() => {
    const fetchCompany = async () => {
      if (!userProfile?.currentCompanyId) return;
      try {
        const docRef = doc(db, "companies", userProfile.currentCompanyId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          setCompanyName(snap.data().name);
        }
      } catch (error) {
        console.error("Error fetching settings:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!loading) fetchCompany();
  }, [userProfile, loading]);

  // --- SAVE CHANGES ---
  const handleSave = async () => {
    if (!userProfile?.currentCompanyId || !companyName.trim()) return;
    
    setIsSaving(true);
    try {
      const docRef = doc(db, "companies", userProfile.currentCompanyId);
      await updateDoc(docRef, {
        name: companyName.trim()
      });
      toast.success("Company settings updated");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update settings");
    } finally {
      setIsSaving(false);
    }
  };

  // --- DELETE COMPANY ---
  const handleDeleteCompany = async () => {
    if (!userProfile?.currentCompanyId || !user) return;

    setIsDeleting(true);
    try {
      const companyId = userProfile.currentCompanyId;
      const batch = writeBatch(db);

      // 1. Delete Company Document
      const companyRef = doc(db, "companies", companyId);
      batch.delete(companyRef);

      // 2. Find ALL employees (including admin) and reset them
      const usersQuery = query(
        collection(db, "users"), 
        where("currentCompanyId", "==", companyId)
      );
      const userSnaps = await getDocs(usersQuery);

      userSnaps.forEach((userDoc) => {
        const userRef = doc(db, "users", userDoc.id);
        batch.update(userRef, {
          currentCompanyId: null,
          role: null // Reset role so they go back to onboarding
        });
      });

      // 3. Commit Batch
      await batch.commit();

      toast.success("Workspace deleted successfully");
      
      // 4. Redirect to Onboarding (Force reload to clear context state)
      window.location.href = "/onboarding";

    } catch (error) {
      console.error(error);
      toast.error("Critical Error: Failed to delete workspace");
      setIsDeleting(false);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Settings</h1>
        <p className="text-slate-500">Manage your workspace preferences.</p>
      </div>

      {/* GENERAL SETTINGS */}
      <Card>
        <CardHeader>
          <CardTitle>General Information</CardTitle>
          <CardDescription>
            Update your company's public profile.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Company Name</Label>
            <Input 
              id="name" 
              value={companyName} 
              onChange={(e) => setCompanyName(e.target.value)} 
            />
          </div>
        </CardContent>
        <CardFooter className="border-t px-6 py-4 bg-slate-50/50 flex justify-end">
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Changes
          </Button>
        </CardFooter>
      </Card>

      {/* DANGER ZONE */}
      <Card className="border-red-100">
        <CardHeader>
          <CardTitle className="text-red-600 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" /> Danger Zone
          </CardTitle>
          <CardDescription>
            Irreversible actions for your workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 border border-red-100 rounded-lg bg-red-50">
            <div>
              <h4 className="font-medium text-red-900">Delete Workspace</h4>
              <p className="text-sm text-red-700">
                Permanently remove your company and all associated tasks.
              </p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isDeleting}>
                  <Trash2 className="mr-2 h-4 w-4" /> Delete Workspace
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete your
                    company data and remove all employees from the workspace.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={handleDeleteCompany}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    {isDeleting ? "Deleting..." : "Yes, Delete Everything"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}