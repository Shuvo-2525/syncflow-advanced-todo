"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
  orderBy,
} from "firebase/firestore";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, User as UserIcon, AlertCircle } from "lucide-react"; // Added AlertCircle
import { toast } from "sonner";
import Link from "next/link"; // Added Link

// --- TYPES ---
type TaskStatus = "todo" | "in_progress" | "review" | "done";

interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: "low" | "medium" | "high";
  assignedToUid: string;
  assignedToName: string;
  createdAt: any;
}

// --- COLUMNS CONFIG ---
const columns: { id: TaskStatus; title: string; color: string }[] = [
  { id: "todo", title: "To Do", color: "bg-slate-100" },
  { id: "in_progress", title: "In Progress", color: "bg-blue-50" },
  { id: "review", title: "Review", color: "bg-yellow-50" },
  { id: "done", title: "Done", color: "bg-green-50" },
];

// --- SORTABLE ITEM COMPONENT ---
function SortableTaskItem({ task }: { task: Task }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { type: "Task", task } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="opacity-50 bg-slate-200 border-2 border-dashed border-slate-400 h-24 rounded-lg"
      />
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="bg-white p-3 rounded-lg shadow-sm border border-slate-200 cursor-grab active:cursor-grabbing hover:border-blue-300 transition-colors space-y-2"
    >
      <div className="flex justify-between items-start">
        <h4 className="font-medium text-sm text-slate-900 line-clamp-2">
          {task.title}
        </h4>
        <Badge
          variant="outline"
          className={`text-[10px] px-1 py-0 h-5 ${
            task.priority === "high"
              ? "text-red-600 border-red-200 bg-red-50"
              : task.priority === "medium"
              ? "text-orange-600 border-orange-200 bg-orange-50"
              : "text-slate-600"
          }`}
        >
          {task.priority}
        </Badge>
      </div>
      <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
        <div className="flex items-center gap-1">
          <UserIcon className="w-3 h-3" />
          <span>{task.assignedToName.split(" ")[0]}</span>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, userProfile } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  
  // New Task Form State
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<"low"|"medium"|"high">("medium");

  // --- DRAG SENSORS ---
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // --- REAL-TIME DATA FETCHING ---
  useEffect(() => {
    if (!userProfile?.currentCompanyId) return;

    const q = query(
      collection(db, "companies", userProfile.currentCompanyId, "tasks"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedTasks = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Task[];
      setTasks(fetchedTasks);
    });

    return () => unsubscribe();
  }, [userProfile?.currentCompanyId]);

  // --- SAFETY CHECK: NO COMPANY ---
  if (!userProfile?.currentCompanyId) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4 text-center p-8 bg-white rounded-lg border border-dashed">
        <AlertCircle className="w-12 h-12 text-yellow-500" />
        <h2 className="text-xl font-semibold text-slate-900">No Workspace Found</h2>
        <p className="text-slate-500 max-w-md">
          You are logged in, but you aren't attached to a company workspace yet. 
          Please go back to onboarding to Create or Join a company.
        </p>
        <Link href="/onboarding">
          <Button>Go to Onboarding</Button>
        </Link>
      </div>
    );
  }

  // --- ACTIONS ---
  const handleCreateTask = async () => {
    if (!newTaskTitle.trim() || !userProfile?.currentCompanyId) return;

    try {
      await addDoc(collection(db, "companies", userProfile.currentCompanyId, "tasks"), {
        title: newTaskTitle,
        description: newTaskDesc,
        status: "todo",
        priority: newTaskPriority,
        assignedToUid: user?.uid,
        assignedToName: user?.displayName || "Unknown",
        createdByUid: user?.uid,
        createdAt: serverTimestamp(),
      });
      
      toast.success("Task created");
      setIsCreateOpen(false);
      setNewTaskTitle("");
      setNewTaskDesc("");
      setNewTaskPriority("medium");
    } catch (error) {
      console.error(error);
      toast.error("Failed to create task");
    }
  };

  const onDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    const activeTask = tasks.find((t) => t.id === activeId);
    const overTask = tasks.find((t) => t.id === overId);
    
    if (!activeTask) return;

    const activeContainer = activeTask.status;
    const overContainer = overTask 
      ? overTask.status 
      : columns.find(c => c.id === overId)?.id as TaskStatus;

    if (!overContainer || activeContainer === overContainer) {
      return;
    }
  };

  const onDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeTask = tasks.find((t) => t.id === activeId);
    
    const overTask = tasks.find((t) => t.id === overId);
    const newStatus = overTask 
      ? overTask.status 
      : columns.find(c => c.id === overId)?.id as TaskStatus;

    if (activeTask && activeTask.status !== newStatus) {
      setTasks((prev) => {
        return prev.map((t) => 
          t.id === activeId ? { ...t, status: newStatus } : t
        );
      });

      if (userProfile?.currentCompanyId) {
        const taskRef = doc(db, "companies", userProfile.currentCompanyId, "tasks", activeId);
        await updateDoc(taskRef, { status: newStatus });
      }
    }
    
    setActiveTask(null);
  };

  return (
    <div className="h-full flex flex-col space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Board</h1>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" /> New Task
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Task</DialogTitle>
              <DialogDescription>
                Add a task to the backlog.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Title</label>
                <Input 
                  placeholder="e.g. Fix Homepage Hero" 
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Description</label>
                <Textarea 
                  placeholder="Details..." 
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Priority</label>
                <Select 
                  value={newTaskPriority} 
                  onValueChange={(v: any) => setNewTaskPriority(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full" onClick={handleCreateTask}>Create Task</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* BOARD AREA */}
      <div className="flex-1 overflow-x-auto">
        <div className="flex gap-4 h-full min-w-[1000px] pb-4">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={(event) => setActiveTask(tasks.find(t => t.id === event.active.id) || null)}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
          >
            {columns.map((col) => (
              <div key={col.id} className={`flex flex-col w-80 rounded-xl ${col.color} p-3 h-full`}>
                <div className="flex items-center justify-between mb-3 px-1">
                  <span className="font-semibold text-slate-700">{col.title}</span>
                  <Badge variant="secondary" className="bg-white/50">
                    {tasks.filter(t => t.status === col.id).length}
                  </Badge>
                </div>
                <ScrollArea className="flex-1">
                  <SortableContext
                    id={col.id}
                    items={tasks.filter(t => t.status === col.id).map(t => t.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-3 min-h-[100px]">
                      {tasks
                        .filter((task) => task.status === col.id)
                        .map((task) => (
                          <SortableTaskItem key={task.id} task={task} />
                        ))}
                    </div>
                  </SortableContext>
                </ScrollArea>
              </div>
            ))}
            <DragOverlay>
              {activeTask ? <SortableTaskItem task={activeTask} /> : null}
            </DragOverlay>
          </DndContext>
        </div>
      </div>
    </div>
  );
}