import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { 
  Calendar, 
  Users, 
  BookOpen, 
  Building, 
  Clock, 
  Plus, 
  Trash2,
  Download,
  Settings,
  AlertCircle
} from 'lucide-react';
import { apiCall } from '../utils/supabase/client';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'faculty' | 'student';
}

interface TimetableParameters {
  classrooms: number;
  batches: number;
  subjects: string[];
  maxClassesPerDay: number;
  classesPerWeek: { [subject: string]: number };
  faculties: { [subject: string]: string[] };
  avgLeavesPerMonth: number;
  fixedSlots: any[];
}

interface AdminDashboardProps {
  user: User;
}

export function AdminDashboard({ user }: AdminDashboardProps) {
  const [parameters, setParameters] = useState<TimetableParameters>({
    classrooms: 10,
    batches: 8,
    subjects: [],
    maxClassesPerDay: 8,
    classesPerWeek: {},
    faculties: {},
    avgLeavesPerMonth: 2,
    fixedSlots: []
  });

  const [newSubject, setNewSubject] = useState('');
  const [newFaculty, setNewFaculty] = useState('');
  const [selectedSubjectForFaculty, setSelectedSubjectForFaculty] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedTimetable, setGeneratedTimetable] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadParameters();
    loadTimetable();
  }, []);

  const loadParameters = async () => {
    try {
      const data = await apiCall('/parameters');
      setParameters(data);
    } catch (error: any) {
      console.error('Error loading parameters:', error);
      setError('Failed to load parameters');
    } finally {
      setIsLoading(false);
    }
  };

  const loadTimetable = async () => {
    try {
      const timetable = await apiCall('/timetable');
      if (timetable && timetable.length > 0) {
        setGeneratedTimetable(timetable);
      }
    } catch (error: any) {
      console.error('Error loading timetable:', error);
    }
  };

  const saveParameters = async () => {
    try {
      await apiCall('/parameters', {
        method: 'POST',
        body: JSON.stringify(parameters)
      });
      alert('Parameters saved successfully!');
    } catch (error: any) {
      console.error('Error saving parameters:', error);
      setError('Failed to save parameters');
    }
  };

  const addSubject = () => {
    if (newSubject && !parameters.subjects.includes(newSubject)) {
      const updated = {
        ...parameters,
        subjects: [...parameters.subjects, newSubject],
        classesPerWeek: { ...parameters.classesPerWeek, [newSubject]: 4 },
        faculties: { ...parameters.faculties, [newSubject]: [] }
      };
      setParameters(updated);
      setNewSubject('');
    }
  };

  const removeSubject = (subject: string) => {
    const subjects = parameters.subjects.filter(s => s !== subject);
    const classesPerWeek = { ...parameters.classesPerWeek };
    const faculties = { ...parameters.faculties };
    delete classesPerWeek[subject];
    delete faculties[subject];

    setParameters({
      ...parameters,
      subjects,
      classesPerWeek,
      faculties
    });
  };

  const addFaculty = () => {
    if (newFaculty && selectedSubjectForFaculty) {
      const updated = {
        ...parameters,
        faculties: {
          ...parameters.faculties,
          [selectedSubjectForFaculty]: [...parameters.faculties[selectedSubjectForFaculty], newFaculty]
        }
      };
      setParameters(updated);
      setNewFaculty('');
    }
  };

  const removeFaculty = (subject: string, faculty: string) => {
    const updated = {
      ...parameters,
      faculties: {
        ...parameters.faculties,
        [subject]: parameters.faculties[subject].filter(f => f !== faculty)
      }
    };
    setParameters(updated);
  };

  const generateTimetable = async () => {
    setIsGenerating(true);
    setError('');
    
    try {
      const response = await apiCall('/generate-timetable', {
        method: 'POST'
      });
      
      setGeneratedTimetable(response.timetable);
      alert('Timetable generated successfully!');
    } catch (error: any) {
      console.error('Error generating timetable:', error);
      setError('Failed to generate timetable: ' + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const exportTimetable = () => {
    if (generatedTimetable) {
      const dataStr = JSON.stringify(generatedTimetable, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'timetable.json';
      link.click();
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Classrooms</p>
                <p className="text-2xl font-bold">{parameters.classrooms}</p>
              </div>
              <Building className="w-8 h-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Batches</p>
                <p className="text-2xl font-bold">{parameters.batches}</p>
              </div>
              <Users className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Subjects</p>
                <p className="text-2xl font-bold">{parameters.subjects.length}</p>
              </div>
              <BookOpen className="w-8 h-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Max Classes/Day</p>
                <p className="text-2xl font-bold">{parameters.maxClassesPerDay}</p>
              </div>
              <Clock className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="parameters" className="space-y-4">
        <TabsList>
          <TabsTrigger value="parameters">Parameters</TabsTrigger>
          <TabsTrigger value="subjects">Subjects & Faculty</TabsTrigger>
          <TabsTrigger value="generate">Generate Timetable</TabsTrigger>
        </TabsList>

        <TabsContent value="parameters">
          <Card>
            <CardHeader>
              <CardTitle>Timetable Parameters</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="classrooms">Number of Classrooms</Label>
                  <Input
                    id="classrooms"
                    type="number"
                    value={parameters.classrooms}
                    onChange={(e) => setParameters({
                      ...parameters,
                      classrooms: parseInt(e.target.value) || 0
                    })}
                  />
                </div>

                <div>
                  <Label htmlFor="batches">Number of Batches</Label>
                  <Input
                    id="batches"
                    type="number"
                    value={parameters.batches}
                    onChange={(e) => setParameters({
                      ...parameters,
                      batches: parseInt(e.target.value) || 0
                    })}
                  />
                </div>

                <div>
                  <Label htmlFor="maxClasses">Max Classes per Day</Label>
                  <Input
                    id="maxClasses"
                    type="number"
                    value={parameters.maxClassesPerDay}
                    onChange={(e) => setParameters({
                      ...parameters,
                      maxClassesPerDay: parseInt(e.target.value) || 0
                    })}
                  />
                </div>

                <div>
                  <Label htmlFor="avgLeaves">Average Leaves per Month</Label>
                  <Input
                    id="avgLeaves"
                    type="number"
                    value={parameters.avgLeavesPerMonth}
                    onChange={(e) => setParameters({
                      ...parameters,
                      avgLeavesPerMonth: parseInt(e.target.value) || 0
                    })}
                  />
                </div>
              </div>

              <Button onClick={saveParameters} className="w-full">
                <Settings className="w-4 h-4 mr-2" />
                Save Parameters
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subjects">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Subjects Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Add new subject"
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                  />
                  <Button onClick={addSubject}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>

                <div className="space-y-2">
                  {parameters.subjects.map((subject) => (
                    <div key={subject} className="flex items-center justify-between p-2 border rounded">
                      <div>
                        <span className="font-medium">{subject}</span>
                        <span className="text-sm text-gray-500 ml-2">
                          ({parameters.classesPerWeek[subject]} classes/week)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          className="w-20"
                          value={parameters.classesPerWeek[subject]}
                          onChange={(e) => setParameters({
                            ...parameters,
                            classesPerWeek: {
                              ...parameters.classesPerWeek,
                              [subject]: parseInt(e.target.value) || 0
                            }
                          })}
                        />
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => removeSubject(subject)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Faculty Management</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <select
                    className="w-full p-2 border rounded"
                    value={selectedSubjectForFaculty}
                    onChange={(e) => setSelectedSubjectForFaculty(e.target.value)}
                  >
                    <option value="">Select subject</option>
                    {parameters.subjects.map((subject) => (
                      <option key={subject} value={subject}>{subject}</option>
                    ))}
                  </select>
                  
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add faculty member"
                      value={newFaculty}
                      onChange={(e) => setNewFaculty(e.target.value)}
                    />
                    <Button onClick={addFaculty}>
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  {parameters.subjects.map((subject) => (
                    <div key={subject} className="p-3 border rounded">
                      <h4 className="font-medium mb-2">{subject}</h4>
                      <div className="flex flex-wrap gap-2">
                        {parameters.faculties[subject]?.map((faculty) => (
                          <Badge key={faculty} variant="secondary" className="flex items-center gap-1">
                            {faculty}
                            <button
                              onClick={() => removeFaculty(subject, faculty)}
                              className="ml-1 hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </Badge>
                        )) || <span className="text-gray-500 text-sm">No faculty assigned</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="generate">
          <Card>
            <CardHeader>
              <CardTitle>Generate Optimized Timetable</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertCircle className="w-4 h-4" />
                <AlertDescription>
                  The timetable generation uses AI optimization algorithms to minimize conflicts 
                  and maximize resource utilization according to NEP 2020 guidelines.
                </AlertDescription>
              </Alert>

              <Button
                onClick={generateTimetable}
                disabled={isGenerating}
                className="w-full"
                size="lg"
              >
                {isGenerating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                    Generating Optimized Timetable...
                  </>
                ) : (
                  <>
                    <Calendar className="w-4 h-4 mr-2" />
                    Generate Timetable
                  </>
                )}
              </Button>

              {generatedTimetable && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">Generated Timetable</h3>
                    <Button variant="outline" onClick={exportTimetable}>
                      <Download className="w-4 h-4 mr-2" />
                      Export
                    </Button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-gray-300">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="border border-gray-300 p-2">Time</th>
                          {generatedTimetable.map((day: any) => (
                            <th key={day.day} className="border border-gray-300 p-2">{day.day}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {generatedTimetable[0]?.slots.map((slot: any, index: number) => (
                          <tr key={index}>
                            <td className="border border-gray-300 p-2 font-medium">{slot.time}</td>
                            {generatedTimetable.map((day: any) => (
                              <td key={day.day} className="border border-gray-300 p-2">
                                <div className="text-sm">
                                  <div className="font-medium">{day.slots[index].subject}</div>
                                  <div className="text-gray-600">{day.slots[index].faculty}</div>
                                  <div className="text-gray-500">{day.slots[index].room} | {day.slots[index].batch}</div>
                                </div>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}