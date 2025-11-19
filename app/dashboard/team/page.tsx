"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  orderBy,
  writeBatch
} from "firebase/firestore";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Loader2, Check, X, UserCheck } from "lucide-react";
import { toast } from "sonner";

interface TeamMember {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: string;
}

interface JoinRequest {
  id: string;
  userUid: string;
  userName: string;
  userEmail: string;
  userPhoto: string;
  status: "pending" | "accepted" | "rejected";
  requestDate: any;
}

export default function TeamPage() {
  const { userProfile, loading } = useAuth();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const isAdmin = userProfile?.role === "company_admin";

  // --- FETCH DATA ---
  useEffect(() => {
    const fetchData = async () => {
      if (!userProfile?.currentCompanyId) return;
      
      setIsLoadingData(true);
      try {
        // 1. Fetch Active Members
        const membersQuery = query(
          collection(db, "users"),
          where("currentCompanyId", "==", userProfile.currentCompanyId)
        );
        const membersSnap = await getDocs(membersQuery);
        const fetchedMembers = membersSnap.docs.map(doc => doc.data() as TeamMember);
        setMembers(fetchedMembers);

        // 2. Fetch Join Requests (If Admin)
        if (isAdmin) {
          const requestsQuery = query(
            collection(db, "companies", userProfile.currentCompanyId, "join_requests"),
            where("status", "==", "pending")
          );
          const requestsSnap = await getDocs(requestsQuery);
          const fetchedRequests = requestsSnap.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as JoinRequest[];
          setRequests(fetchedRequests);
        }

      } catch (error) {
        console.error("Error fetching team data:", error);
        toast.error("Failed to load team data");
      } finally {
        setIsLoadingData(false);
      }
    };

    if (!loading) {
      fetchData();
    }
  }, [userProfile, loading, isAdmin]);

  // --- HANDLE REQUESTS ---
  const handleRequest = async (request: JoinRequest, action: "accept" | "reject") => {
    if (!userProfile?.currentCompanyId) return;

    try {
      const batch = writeBatch(db);

      // 1. Update Request Status
      const requestRef = doc(db, "companies", userProfile.currentCompanyId, "join_requests", request.id);
      batch.update(requestRef, { status: action === "accept" ? "accepted" : "rejected" });

      // 2. If Accepted, Update User Profile
      if (action === "accept") {
        const userRef = doc(db, "users", request.userUid);
        batch.update(userRef, {
          currentCompanyId: userProfile.currentCompanyId,
          role: "employee"
        });
      }

      await batch.commit();

      // 3. Update Local State
      setRequests(prev => prev.filter(r => r.id !== request.id));
      
      if (action === "accept") {
        setMembers(prev => [...prev, {
          uid: request.userUid,
          displayName: request.userName,
          email: request.userEmail,
          photoURL: request.userPhoto,
          role: "employee"
        }]);
        toast.success(`Accepted ${request.userName} to the team`);
      } else {
        toast.info(`Rejected request from ${request.userName}`);
      }

    } catch (error) {
      console.error(error);
      toast.error("Action failed");
    }
  };

  if (loading || isLoadingData) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Team Management</h1>
          <p className="text-slate-500">
            Manage your organization members and permissions.
          </p>
        </div>
      </div>

      <Tabs defaultValue="members" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
          <TabsTrigger value="members">Active Members ({members.length})</TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="requests">
              Join Requests
              {requests.length > 0 && (
                <Badge variant="destructive" className="ml-2 px-1.5 py-0 h-5 text-xs">
                  {requests.length}
                </Badge>
              )}
            </TabsTrigger>
          )}
        </TabsList>

        {/* ACTIVE MEMBERS TAB */}
        <TabsContent value="members" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.uid}>
                      <TableCell className="flex items-center gap-3 font-medium">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={member.photoURL} />
                          <AvatarFallback>{member.displayName?.[0]}</AvatarFallback>
                        </Avatar>
                        {member.displayName}
                      </TableCell>
                      <TableCell>{member.email}</TableCell>
                      <TableCell>
                        <Badge variant={member.role === "company_admin" ? "default" : "secondary"}>
                          {member.role?.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="flex items-center justify-end text-green-600 text-sm">
                          <Check className="w-3 h-3 mr-1" /> Active
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* REQUESTS TAB (ADMIN ONLY) */}
        {isAdmin && (
          <TabsContent value="requests" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Pending Requests</CardTitle>
                <CardDescription>Users waiting to join your workspace.</CardDescription>
              </CardHeader>
              <CardContent>
                {requests.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 bg-slate-50 rounded-lg border border-dashed">
                    <UserCheck className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>No pending requests</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {requests.map((req) => (
                      <div key={req.id} className="flex items-center justify-between p-4 border rounded-lg bg-white">
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={req.userPhoto} />
                            <AvatarFallback>{req.userName[0]}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-slate-900">{req.userName}</p>
                            <p className="text-sm text-slate-500">{req.userEmail}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleRequest(req, "reject")}
                          >
                            <X className="w-4 h-4 mr-1" /> Reject
                          </Button>
                          <Button 
                            size="sm"
                            onClick={() => handleRequest(req, "accept")}
                          >
                            <Check className="w-4 h-4 mr-1" /> Accept
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}