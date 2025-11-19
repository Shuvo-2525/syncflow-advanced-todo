"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import { 
  doc, 
  setDoc, 
  serverTimestamp, 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc 
} from "firebase/firestore";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Building2, UserPlus, Loader2, CheckCircle2, Search, Send } from "lucide-react";
import { toast } from "sonner";

export default function OnboardingPage() {
  const { user, userProfile, loading, refreshProfile } = useAuth(); // Added refreshProfile
  const router = useRouter();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [companyName, setCompanyName] = useState("");

  // Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [requestSent, setRequestSent] = useState<string | null>(null);

  // Protect Route
  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/");
      } else if (userProfile) {
        // If they already have a profile, kick them to dashboard
        router.push("/dashboard");
      }
    }
  }, [user, userProfile, loading, router]);

  // --- LOGIC: CREATE COMPANY ---
  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !companyName.trim()) return;

    setIsSubmitting(true);
    try {
      const companyRef = doc(collection(db, "companies"));
      
      // 1. Create Company
      await setDoc(companyRef, {
        id: companyRef.id,
        name: companyName.trim(),
        ownerUid: user.uid,
        status: "pending", 
        subscriptionPlan: "free",
        createdAt: serverTimestamp(),
        metadata: {
          employeeCount: 1,
        }
      });

      // 2. Create User Profile
      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        role: "company_admin",
        currentCompanyId: companyRef.id,
        createdAt: serverTimestamp(),
      });

      // 3. Refresh Context so the app knows we are now an Admin
      await refreshProfile();
      
      toast.success("Company created successfully!");
      // Redirect will happen automatically due to useEffect

    } catch (error: any) {
      console.error(error);
      toast.error("Error creating company", { description: error.message });
      setIsSubmitting(false);
    }
  };

  // --- LOGIC: SEARCH COMPANIES ---
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setSearchResults([]);
    try {
      const q = query(
        collection(db, "companies"), 
        where("name", ">=", searchQuery),
        where("name", "<=", searchQuery + '\uf8ff')
      );
      
      const querySnapshot = await getDocs(q);
      const companies = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setSearchResults(companies);
      if (companies.length === 0) {
        toast.info("No companies found with that name.");
      }

    } catch (error: any) {
      console.error(error);
      toast.error("Search failed", { description: error.message });
    } finally {
      setIsSearching(false);
    }
  };

  // --- LOGIC: SEND JOIN REQUEST ---
  const handleJoinRequest = async (companyId: string, companyName: string) => {
    if(!user) return;
    
    try {
      await addDoc(collection(db, "companies", companyId, "join_requests"), {
        userUid: user.uid,
        userName: user.displayName || user.email,
        userEmail: user.email,
        userPhoto: user.photoURL,
        status: "pending",
        requestDate: serverTimestamp()
      });

      setRequestSent(companyId);
      toast.success(`Request sent to ${companyName}`, {
        description: "Wait for an admin to accept you.",
      });

    } catch (error: any) {
      console.error(error);
      toast.error("Failed to send request", { description: error.message });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-2xl w-full space-y-8 text-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            Welcome, {user?.displayName?.split(" ")[0]}!
          </h2>
          <p className="mt-2 text-lg text-slate-600">
            How would you like to use SyncFlow?
          </p>
        </div>

        <Tabs defaultValue="create" className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-16 p-1 bg-slate-200/50">
            <TabsTrigger value="create" className="h-full text-base">
              <Building2 className="w-5 h-5 mr-2" />
              Create a Company
            </TabsTrigger>
            <TabsTrigger value="join" className="h-full text-base">
              <UserPlus className="w-5 h-5 mr-2" />
              Join a Team
            </TabsTrigger>
          </TabsList>

          {/* CREATE COMPANY TAB */}
          <TabsContent value="create" className="mt-6">
            <Card className="border-2 border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle>Setup your Workspace</CardTitle>
                <CardDescription>
                  You will be the Administrator of this new organization.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateCompany} className="space-y-4">
                  <div className="space-y-2 text-left">
                    <Label htmlFor="companyName">Company Name</Label>
                    <Input
                      id="companyName"
                      placeholder="Acme Inc."
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="bg-blue-50 p-4 rounded-md text-sm text-blue-700 text-left flex gap-3">
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-medium">Free Plan Includes:</p>
                      <ul className="list-disc list-inside opacity-90">
                        <li>Up to 5 Team Members</li>
                        <li>Unlimited Tasks</li>
                      </ul>
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Create Workspace"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* JOIN TEAM TAB */}
          <TabsContent value="join" className="mt-6">
            <Card className="border-2 border-slate-200 shadow-sm">
              <CardHeader>
                <CardTitle>Find your Team</CardTitle>
                <CardDescription>
                  Search for your company and request to join.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                 <form onSubmit={handleSearch} className="flex gap-2">
                    <Input 
                      placeholder="Search company name..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <Button type="submit" disabled={isSearching}>
                      {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    </Button>
                 </form>

                 <div className="space-y-3">
                    {searchResults.map((company) => (
                      <div key={company.id} className="flex items-center justify-between p-4 border rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors">
                        <div className="text-left">
                          <p className="font-semibold text-slate-900">{company.name}</p>
                          <p className="text-xs text-slate-500">ID: {company.id.slice(0,8)}...</p>
                        </div>
                        {requestSent === company.id ? (
                           <Button variant="secondary" size="sm" disabled className="text-green-600">
                             <CheckCircle2 className="w-4 h-4 mr-1" /> Sent
                           </Button>
                        ) : (
                           <Button size="sm" onClick={() => handleJoinRequest(company.id, company.name)}>
                             Request <Send className="w-3 h-3 ml-2" />
                           </Button>
                        )}
                      </div>
                    ))}
                    {searchResults.length === 0 && !isSearching && searchQuery && (
                      <p className="text-sm text-slate-400 italic">No results found</p>
                    )}
                 </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}