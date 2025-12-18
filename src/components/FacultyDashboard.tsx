import React, { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "./ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "./ui/tabs";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";
import { Textarea } from "./ui/textarea";
import { Calendar } from "./ui/calendar";
import {
  Calendar as CalendarIcon,
  Clock,
  BookOpen,
  Users,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Plus,
  Settings,
} from "lucide-react";
import { apiCall } from "../utils/supabase/client";

interface User {
  id: string;
  name: string;
  email: string;
  role: "admin" | "faculty" | "student";
  department?: string;
}

interface LeaveRequest {
  id: string;
  date: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  replacementArranged: boolean;
}

interface FacultyDashboardProps {
  user: User;
}

export function FacultyDashboard({
  user,
}: FacultyDashboardProps) {
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [selectedDate, setSelectedDate] = useState<
    Date | undefined
  >(new Date());
  const [leaveReason, setLeaveReason] = useState("");
  const [timetable, setTimetable] = useState<any>(null);
  const [parameters, setParameters] = useState({
    maxClassesPerDay: 4,
    preferredTimeSlots: [
      "9:00-10:00",
      "10:00-11:00",
      "11:00-12:00",
    ],
    subjects: ["Mathematics", "Advanced Calculus"],
    unavailableDays: [] as string[],
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [user.id]);

  const loadData = async () => {
    try {
      // Load faculty leaves
      const leavesData = await apiCall(`/leaves/${user.id}`);
      setLeaves(leavesData);

      // Load faculty parameters
      const paramsData = await apiCall(
        `/faculty/${user.id}/parameters`,
      );
      setParameters(paramsData);

      // Load current timetable
      const timetableData = await apiCall("/timetable");
      setTimetable(timetableData);
    } catch (error: any) {
      console.error("Error loading faculty data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const submitLeaveRequest = async () => {
    if (!selectedDate || !leaveReason) return;

    try {
      const response = await apiCall("/leaves", {
        method: "POST",
        body: JSON.stringify({
          date: selectedDate.toISOString().split("T")[0],
          reason: leaveReason,
        }),
      });

      // Refresh leaves data
      const updatedLeaves = await apiCall(`/leaves/${user.id}`);
      setLeaves(updatedLeaves);

      setLeaveReason("");
      setSelectedDate(undefined);

      alert("Leave request submitted successfully!");
    } catch (error: any) {
      console.error("Error submitting leave request:", error);
      alert("Failed to submit leave request: " + error.message);
    }
  };

  const saveParameters = async () => {
    try {
      const response = await apiCall(
        `/faculty/${user.id}/parameters`,
        {
          method: "POST",
          body: JSON.stringify(parameters),
        },
      );

      alert(
        "Parameters updated successfully! Timetable has been regenerated.",
      );

      // Reload timetable data
      await loadData();
    } catch (error: any) {
      console.error("Error saving parameters:", error);
      alert("Failed to save parameters: " + error.message);
    }
  };

  const getMyClasses = () => {
    if (!timetable) return [];

    const myClasses: any[] = [];
    console.log("Looking for classes for faculty:", user.name);
    console.log("Timetable data:", timetable);

    timetable.forEach((day: any) => {
      day.slots.forEach((slot: any) => {
        console.log(
          "Checking slot faculty:",
          slot.faculty,
          "vs user name:",
          user.name,
        );
        if (slot.faculty === user.name) {
          myClasses.push({
            ...slot,
            day: day.day,
          });
        }
      });
    });

    console.log("Found classes for", user.name, ":", myClasses);
    return myClasses;
  };

  const myClasses = getMyClasses();
  const pendingLeaves = leaves.filter(
    (l) => l.status === "pending",
  ).length;
  const approvedLeaves = leaves.filter(
    (l) => l.status === "approved",
  ).length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  Total Classes
                </p>
                <p className="text-2xl font-bold">
                  {myClasses.length}
                </p>
              </div>
              <BookOpen className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  Avg Classes/Day
                </p>
                <p className="text-2xl font-bold">
                  {(myClasses.length / 5).toFixed(1)}
                </p>
              </div>
              <Clock className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  Pending Leaves
                </p>
                <p className="text-2xl font-bold">
                  {pendingLeaves}
                </p>
              </div>
              <AlertTriangle className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">
                  Approved Leaves
                </p>
                <p className="text-2xl font-bold">
                  {approvedLeaves}
                </p>
              </div>
              <CheckCircle className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="schedule" className="space-y-4">
        <TabsList>
          <TabsTrigger value="schedule">
            My Schedule
          </TabsTrigger>
          <TabsTrigger value="leaves">
            Leave Management
          </TabsTrigger>
          <TabsTrigger value="parameters">
            Parameters
          </TabsTrigger>
        </TabsList>

        <TabsContent value="schedule">
          <Card>
            <CardHeader>
              <CardTitle>My Class Schedule</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Debug Information */}
              <div className="mb-4 p-3 bg-gray-100 rounded-lg text-sm">
                <div className="font-medium mb-2">
                  Debug Information:
                </div>
                <div>
                  Your Name: <strong>{user.name}</strong>
                </div>
                <div>
                  Timetable Available:{" "}
                  <strong>{timetable ? "Yes" : "No"}</strong>
                </div>
                <div>
                  Classes Found:{" "}
                  <strong>{myClasses.length}</strong>
                </div>
                {timetable && timetable.length > 0 && (
                  <div>
                    Sample Faculty Names in Timetable:{" "}
                    {Array.from(
                      new Set(
                        timetable.flatMap((day: any) =>
                          day.slots.map(
                            (slot: any) => slot.faculty,
                          ),
                        ),
                      ),
                    )
                      .slice(0, 5)
                      .join(", ")}
                  </div>
                )}
              </div>

              {timetable && timetable.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-gray-300">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="border border-gray-300 p-2">
                          Time
                        </th>
                        {timetable.map((day: any) => (
                          <th
                            key={day.day}
                            className="border border-gray-300 p-2"
                          >
                            {day.day}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {timetable[0]?.slots.map(
                        (slot: any, index: number) => (
                          <tr key={index}>
                            <td className="border border-gray-300 p-2 font-medium">
                              {slot.time}
                            </td>
                            {timetable.map((day: any) => (
                              <td
                                key={day.day}
                                className="border border-gray-300 p-2"
                              >
                                {day.slots[index].faculty ===
                                user.name ? (
                                  <div className="bg-blue-50 p-2 rounded">
                                    <div className="font-medium text-blue-800">
                                      {day.slots[index].subject}
                                    </div>
                                    <div className="text-blue-600 text-sm">
                                      {day.slots[index].room}
                                    </div>
                                    <div className="text-blue-500 text-sm">
                                      {day.slots[index].batch}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-gray-300">
                                    {day.slots[index]
                                      .faculty ===
                                    "TBA (No Faculty Available)"
                                      ? "TBA"
                                      : day.slots[index]
                                            .faculty ===
                                          user.name
                                        ? "Your Class"
                                        : "Free"}
                                  </div>
                                )}
                              </td>
                            ))}
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Alert>
                  <AlertTriangle className="w-4 h-4" />
                  <AlertDescription>
                    No timetable has been generated yet. Please
                    update your parameters to trigger timetable
                    generation, or contact the administrator to
                    generate a system-wide timetable.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leaves">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Apply for Leave</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Select Date</Label>
                  <div className="mt-2">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={setSelectedDate}
                      className="rounded-md border"
                      disabled={(date) => date < new Date()}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="reason">
                    Reason for Leave
                  </Label>
                  <Textarea
                    id="reason"
                    placeholder="Please provide a reason for your leave request"
                    value={leaveReason}
                    onChange={(e) =>
                      setLeaveReason(e.target.value)
                    }
                  />
                </div>

                <Button
                  onClick={submitLeaveRequest}
                  disabled={!selectedDate || !leaveReason}
                  className="w-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Submit Leave Request
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Leave History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {leaves.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">
                      No leave requests yet
                    </p>
                  ) : (
                    leaves.map((leave) => (
                      <div
                        key={leave.id}
                        className="p-3 border rounded-lg"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium">
                            {leave.date}
                          </span>
                          <Badge
                            variant={
                              leave.status === "approved"
                                ? "default"
                                : leave.status === "rejected"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {leave.status === "approved" && (
                              <CheckCircle className="w-3 h-3 mr-1" />
                            )}
                            {leave.status === "rejected" && (
                              <XCircle className="w-3 h-3 mr-1" />
                            )}
                            {leave.status === "pending" && (
                              <Clock className="w-3 h-3 mr-1" />
                            )}
                            {leave.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">
                          {leave.reason}
                        </p>
                        {leave.replacementArranged && (
                          <p className="text-xs text-green-600">
                            ✓ Replacement arrangement made
                            automatically
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="parameters">
          <Card>
            <CardHeader>
              <CardTitle>
                Faculty Preferences & Parameters
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertTriangle className="w-4 h-4" />
                <AlertDescription>
                  Updating these parameters will trigger
                  automatic timetable regeneration according to
                  NEP 2020 guidelines and institutional
                  policies.
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="maxClasses">
                    Maximum Classes per Day
                  </Label>
                  <Input
                    id="maxClasses"
                    type="number"
                    value={parameters.maxClassesPerDay}
                    onChange={(e) =>
                      setParameters({
                        ...parameters,
                        maxClassesPerDay:
                          parseInt(e.target.value) || 0,
                      })
                    }
                  />
                </div>

                <div>
                  <Label>Subjects I Teach</Label>
                  <div className="mt-2 space-y-2">
                    {parameters.subjects.map(
                      (subject, index) => (
                        <div
                          key={index}
                          className="flex items-center gap-2"
                        >
                          <Input
                            value={subject}
                            onChange={(e) => {
                              const newSubjects = [
                                ...parameters.subjects,
                              ];
                              newSubjects[index] =
                                e.target.value;
                              setParameters({
                                ...parameters,
                                subjects: newSubjects,
                              });
                            }}
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const newSubjects =
                                parameters.subjects.filter(
                                  (_, i) => i !== index,
                                );
                              setParameters({
                                ...parameters,
                                subjects: newSubjects,
                              });
                            }}
                          >
                            Remove
                          </Button>
                        </div>
                      ),
                    )}
                    <Button
                      variant="outline"
                      onClick={() =>
                        setParameters({
                          ...parameters,
                          subjects: [
                            ...parameters.subjects,
                            "",
                          ],
                        })
                      }
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Subject
                    </Button>
                  </div>
                </div>
              </div>

              <div>
                <Label>Preferred Time Slots</Label>
                <div className="mt-2 grid grid-cols-2 md:grid-cols-3 gap-2">
                  {[
                    "9:00-10:00",
                    "10:00-11:00",
                    "11:00-12:00",
                    "12:00-1:00",
                    "2:00-3:00",
                    "3:00-4:00",
                    "4:00-5:00",
                  ].map((slot) => (
                    <label
                      key={slot}
                      className="flex items-center space-x-2"
                    >
                      <input
                        type="checkbox"
                        checked={parameters.preferredTimeSlots.includes(
                          slot,
                        )}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setParameters({
                              ...parameters,
                              preferredTimeSlots: [
                                ...parameters.preferredTimeSlots,
                                slot,
                              ],
                            });
                          } else {
                            setParameters({
                              ...parameters,
                              preferredTimeSlots:
                                parameters.preferredTimeSlots.filter(
                                  (s) => s !== slot,
                                ),
                            });
                          }
                        }}
                      />
                      <span className="text-sm">{slot}</span>
                    </label>
                  ))}
                </div>
              </div>

              <Button
                onClick={saveParameters}
                className="w-full"
              >
                <Settings className="w-4 h-4 mr-2" />
                Save Parameters & Regenerate Timetable
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}