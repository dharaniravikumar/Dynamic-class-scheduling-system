// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { 
  Calendar, 
  Clock, 
  BookOpen, 
  Users, 
  Star,
  User,
  MapPin,
  Info,
  CheckCircle
} from 'lucide-react';
import { apiCall } from '../utils/supabase/client';
import { toast } from 'sonner';
import { supabase } from '../utils/supabase/client';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'faculty' | 'student';
  department?: string;
  semester?: number;
}

interface Faculty {
  id: string;
  name: string;
  department: string;
  subjects: string[];
  rating: number;
  experience: string;
  specialization: string;
  image?: string;
}

interface StudentDashboardProps {
  user: User;
}



export function StudentDashboard({ user }: StudentDashboardProps) {
  const [timetable, setTimetable] = useState<any>(null);
  const [selectedFaculties, setSelectedFaculties] = useState<{[subject: string]: string}>({});
  const [availableFaculties, setAvailableFaculties] = useState<Faculty[]>([]);
  const [enrolledSubjects, setEnrolledSubjects] = useState<string[]>([]);
  const [selectingSubjects, setSelectingSubjects] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [user.id]);

  // If no enrolled subjects, prompt student to select from available subjects
  useEffect(() => {
    if (enrolledSubjects.length === 0 && availableFaculties.length > 0) {
      // Collect all unique subjects from availableFaculties
      const allSubjects = Array.from(new Set(availableFaculties.flatMap(f => f.subjects)));
      if (allSubjects.length > 0) setSelectingSubjects(true);
    }
  }, [enrolledSubjects, availableFaculties]);

  useEffect(() => {
    // Subscribe to realtime changes so students see updates immediately
    let mounted = true

    const fetchAll = async () => {
      try {
        const faculties = await apiCall('/faculties')
        if (mounted && Array.isArray(faculties)) setAvailableFaculties(faculties)

        const tt = await apiCall('/timetable')
        if (mounted) setTimetable(tt)
      } catch (err) {
        console.error('Error fetching initial faculties/timetable:', err)
      }
    }

    fetchAll()

    const channel = supabase
      .channel('public:kv_store_5fa0e413')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_store_5fa0e413' }, (payload: any) => {
        try {
          const key = payload?.record?.key || payload?.new?.key || payload?.old?.key
          if (!key) return

          if (key === 'current:timetable' || key.startsWith('faculty:')) {
            ;(async () => {
              try {
                const faculties = await apiCall('/faculties')
                if (mounted && Array.isArray(faculties)) setAvailableFaculties(faculties)

                const tt = await apiCall('/timetable')
                if (mounted) setTimetable(tt)
              } catch (err) {
                console.error('Error refreshing after realtime event:', err)
              }
            })()
          }
        } catch (err) {
          console.error('Error handling realtime payload:', err)
        }
      })
      .subscribe()

    return () => {
      mounted = false
      try { supabase.removeChannel(channel) } catch (e) { /* ignore */ }
    }
  }, [user.id])

  const refreshNow = async () => {
    try {
      const faculties = await apiCall('/faculties')
      if (Array.isArray(faculties)) setAvailableFaculties(faculties)

      const tt = await apiCall('/timetable')
      setTimetable(tt)
    } catch (err) {
      console.error('Manual refresh failed:', err)
    }
  }

  const loadData = async () => {
    try {
      // Load current timetable
      const timetableData = await apiCall('/timetable');
      setTimetable(timetableData);

      // Load selected faculties
      const selectionsData = await apiCall(`/student/${user.id}/faculty-selection`);
      setSelectedFaculties(selectionsData);

      // Load enrolled subjects for student (if stored)
      const storedSubjects = await apiCall(`/student/${user.id}/enrolled-subjects`).catch(() => []);
      if (Array.isArray(storedSubjects) && storedSubjects.length > 0) {
        setEnrolledSubjects(storedSubjects);
      }
    } catch (error: any) {
      console.error('Error loading student data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const selectFaculty = async (subject: string, facultyId: string) => {
    const updated = { ...selectedFaculties, [subject]: facultyId };
    setSelectedFaculties(updated);
    try {
      await apiCall(`/student/${user.id}/faculty-selection`, {
        method: 'POST',
        body: JSON.stringify(updated)
      });

      const response = await apiCall(`/generate-timetable`, {
        method: 'POST',
        body: JSON.stringify({ studentId: user.id, facultySelections: updated })
      });

      if (response && response.timetable) {
        setTimetable(response.timetable);
        toast.success('Faculty selected and timetable updated!');
      }
    } catch (error: any) {
      toast.error('Error saving selection or generating timetable.');
      console.error('Error saving faculty selection or generating timetable:', error);
    }
  };

  const getMyClasses = () => {
    if (!timetable) return [];
    
    const myClasses: any[] = [];
    timetable.forEach((day: any) => {
      day.slots.forEach((slot: any) => {
        if (enrolledSubjects.includes(slot.subject)) {
          myClasses.push({
            ...slot,
            day: day.day
          });
        }
      });
    });
    return myClasses;
  };

  const getUpcomingClasses = () => {
    const myClasses = getMyClasses();
    const today = new Date().getDay();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayName = dayNames[today];
    
    return myClasses.filter(cls => cls.day === todayName).slice(0, 3);
  };

  const myClasses = getMyClasses();
  const upcomingClasses = getUpcomingClasses();
  const totalSubjects = enrolledSubjects.length;
  const facultySelectionComplete = Object.keys(selectedFaculties).length;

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
                <p className="text-sm text-gray-600">Total Classes</p>
                <p className="text-2xl font-bold">{myClasses.length}</p>
              </div>
              <BookOpen className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Subjects</p>
                <p className="text-2xl font-bold">{totalSubjects}</p>
              </div>
              <Users className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Today's Classes</p>
                <p className="text-2xl font-bold">{upcomingClasses.length}</p>
              </div>
              <Clock className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Semester</p>
                <p className="text-2xl font-bold">{user.semester || 'N/A'}</p>
              </div>
              <Calendar className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="timetable" className="space-y-4">
        <TabsList>
          <TabsTrigger value="timetable">My Timetable</TabsTrigger>
          <TabsTrigger value="faculty">Select Faculty</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
        </TabsList>

        <TabsContent value="timetable">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Weekly Timetable</CardTitle>
                  <Button size="sm" onClick={refreshNow} className="text-sm">Refresh</Button>
                </CardHeader>
                <CardContent>
                  {timetable ? (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-gray-300">
                        <thead>
                          <tr className="bg-gray-50">
                            <th className="border border-gray-300 p-2">Time</th>
                            {timetable.map((day: any) => (
                              <th key={day.day} className="border border-gray-300 p-2">{day.day}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {timetable[0]?.slots.map((slot: any, index: number) => (
                            <tr key={index}>
                              <td className="border border-gray-300 p-2 font-medium">{slot.time}</td>
                              {timetable.map((day: any) => (
                                <td key={day.day} className="border border-gray-300 p-2">
                                  {enrolledSubjects.includes(day.slots[index].subject) ? (
                                    <div className="bg-blue-50 p-2 rounded">
                                      <div className="font-medium text-blue-800">{day.slots[index].subject}</div>
                                      <div className="text-blue-600 text-sm">
                                        Faculty: <span className="font-semibold">{day.slots[index].faculty}</span>
                                      </div>
                                      <div className="text-blue-500 text-sm">
                                        <MapPin className="w-3 h-3 inline mr-1" />
                                        Room: {day.slots[index].room}
                                      </div>
                                      <div className="text-blue-500 text-xs">Batch: {day.slots[index].batch}</div>
                                    </div>
                                  ) : (
                                    <div className="text-gray-300">Free</div>
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <Alert>
                      <Info className="w-4 h-4" />
                      <AlertDescription>
                        No timetable available yet. Please contact your academic coordinator.
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </div>

            <div>
              <Card>
                <CardHeader>
                  <CardTitle>Today's Classes</CardTitle>
                </CardHeader>
                <CardContent>
                  {upcomingClasses.length > 0 ? (
                    <div className="space-y-3">
                      {upcomingClasses.map((cls, index) => (
                        <div key={index} className="p-3 bg-blue-50 rounded-lg">
                          <div className="font-medium text-blue-800">{cls.subject}</div>
                          <div className="text-blue-600 text-sm">{cls.time}</div>
                          <div className="text-blue-500 text-sm">
                            <User className="w-3 h-3 inline mr-1" />
                            {cls.faculty}
                          </div>
                          <div className="text-blue-500 text-sm">
                            <MapPin className="w-3 h-3 inline mr-1" />
                            {cls.room}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-4">No classes today!</p>
                  )}
                </CardContent>
              </Card>

              <Card className="mt-4">
                <CardHeader>
                  <CardTitle>Quick Info</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Department:</span>
                    <span className="font-medium">{user.department}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Semester:</span>
                    <span className="font-medium">{user.semester}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Subjects:</span>
                    <span className="font-medium">{totalSubjects}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Faculty Selected:</span>
                    <span className="font-medium">{facultySelectionComplete}/{totalSubjects}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="faculty">
          <Card>
            <CardHeader>
              <CardTitle>Select Faculty for Your Subjects</CardTitle>
              <p className="text-sm text-gray-600">
                Choose your preferred faculty members for each subject. This helps in creating personalized learning experiences.
              </p>
            </CardHeader>
            <CardContent>
              {selectingSubjects ? (
                <div className="mb-6">
                  <h4 className="font-semibold mb-2">Select your enrolled subjects:</h4>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(new Set(availableFaculties.flatMap(f => f.subjects))).map(subject => (
                      <Button
                        key={subject}
                        variant={enrolledSubjects.includes(subject) ? 'default' : 'outline'}
                        onClick={() => {
                          setEnrolledSubjects(prev => prev.includes(subject)
                            ? prev.filter(s => s !== subject)
                            : [...prev, subject]);
                        }}
                      >
                        {subject}
                      </Button>
                    ))}
                  </div>
                  <Button
                    className="mt-4"
                    disabled={enrolledSubjects.length === 0}
                    onClick={async () => {
                      // Save enrolled subjects for student
                      await apiCall(`/student/${user.id}/enrolled-subjects`, {
                        method: 'POST',
                        body: JSON.stringify(enrolledSubjects)
                      });
                      setSelectingSubjects(false);
                    }}
                  >Save Subjects</Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {enrolledSubjects.map((subject) => (
                    <div key={subject} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold">{subject}</h3>
                        {selectedFaculties[subject] && (
                          <Badge variant="default">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Selected
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-3">
                        {availableFaculties.length === 0 ? (
                          <div className="text-gray-500 text-center py-4">No faculty available. Please wait for faculty to update their slots and subjects.</div>
                        ) : (
                          availableFaculties
                            .filter(faculty => faculty.subjects.some(s => s.toLowerCase() === subject.toLowerCase()))
                            .map((faculty) => (
                              <div
                                key={faculty.id}
                                className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                                  selectedFaculties[subject] === faculty.id
                                    ? 'border-blue-500 bg-blue-50'
                                    : 'hover:bg-gray-50'
                                }`}
                                onClick={() => selectFaculty(subject, faculty.id)}
                              >
                                <div className="flex items-center space-x-3">
                                  <Avatar className="w-10 h-10">
                                    <AvatarImage src={faculty.image} alt={faculty.name} />
                                    <AvatarFallback>
                                      {faculty.name.split(' ').map(n => n[0]).join('')}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1">
                                    <div className="font-medium">{faculty.name}</div>
                                    <div className="text-sm text-gray-600">{faculty.department}</div>
                                    <div className="flex items-center gap-2 mt-1">
                                      <div className="flex items-center">
                                        <Star className="w-3 h-3 text-yellow-400 fill-current" />
                                        <span className="text-xs ml-1">{faculty.rating}</span>
                                      </div>
                                      <span className="text-xs text-gray-500">{faculty.experience}</span>
                                    </div>
                                  </div>
                                </div>
                                <div className="mt-2 text-xs text-gray-600">
                                  <strong>Specialization:</strong> {faculty.specialization}
                                </div>
                              </div>
                            ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Student Profile</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center space-x-4">
                    <Avatar className="w-20 h-20">
                      <AvatarImage src={`https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face`} alt={user.name} />
                      <AvatarFallback>
                        {user.name.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="text-xl font-semibold">{user.name}</h3>
                      <p className="text-gray-600">{user.email}</p>
                      <Badge variant="outline">{user.role.toUpperCase()}</Badge>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Department:</span>
                      <span className="font-medium">{user.department}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Current Semester:</span>
                      <span className="font-medium">{user.semester}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Student ID:</span>
                      <span className="font-medium">{user.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Academic Year:</span>
                      <span className="font-medium">2024-25</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold">Enrolled Subjects</h4>
                  <div className="space-y-2">
                    {enrolledSubjects.map((subject, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <span>{subject}</span>
                        {selectedFaculties[subject] ? (
                          <Badge variant="default" className="text-xs">
                            Faculty Selected
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs">
                            No Faculty
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}