import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Alert, AlertDescription } from './ui/alert';
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import { supabase, apiCall } from '../utils/supabase/client';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'faculty' | 'student';
  department?: string;
  semester?: number;
}

interface LoginFormProps {
  onLogin: (user: User) => void;
}

export function LoginForm({ onLogin }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('');
  const [selectedRole, setSelectedRole] = useState<'admin' | 'faculty' | 'student'>('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSignupMode, setIsSignupMode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      if (isSignupMode) {
        // Sign up new user
        const userData = {
          email,
          password,
          name,
          role: selectedRole,
          department: selectedRole !== 'admin' ? department : undefined,
          semester: selectedRole === 'student' ? parseInt(semester) : undefined
        };

        await apiCall('/signup', {
          method: 'POST',
          body: JSON.stringify(userData)
        });

        // After successful signup, sign in
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) throw signInError;

        const user = data.user.user_metadata;
        onLogin({
          id: data.user.id,
          name: user.name,
          email: data.user.email!,
          role: user.role,
          department: user.department,
          semester: user.semester
        });
      } else {
        // Sign in existing user
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) throw signInError;

        const user = data.user.user_metadata;
        onLogin({
          id: data.user.id,
          name: user.name,
          email: data.user.email!,
          role: user.role,
          department: user.department,
          semester: user.semester
        });
      }
    } catch (error: any) {
      console.error('Authentication error:', error);
      setError(error.message || 'Authentication failed. Please try again.');
    }

    setIsLoading(false);
  };

  const fillDemoCredentials = (role: 'admin' | 'faculty' | 'student') => {
    const demoCredentials = {
      admin: { email: 'admin@college.edu', password: 'admin123', name: 'Dr. Sarah Wilson' },
      faculty: { email: 'faculty@college.edu', password: 'faculty123', name: 'Prof. John Smith', department: 'Computer Science' },
      student: { email: 'student@college.edu', password: 'student123', name: 'Alice Johnson', department: 'Computer Science', semester: '5' }
    };

    const creds = demoCredentials[role];
    setEmail(creds.email);
    setPassword(creds.password);
    setName(creds.name);
    setDepartment(creds.department || '');
    setSemester(creds.semester || '');
    setSelectedRole(role);
  };

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="text-center">
            {isSignupMode ? 'Create Account' : 'Login to Your Account'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="role">Role</Label>
              <Select value={selectedRole} onValueChange={(value: 'admin' | 'faculty' | 'student') => setSelectedRole(value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select your role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Administrator</SelectItem>
                  <SelectItem value="faculty">Faculty</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isSignupMode && (
              <div>
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>
            )}

            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
              />
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isSignupMode && selectedRole !== 'admin' && (
              <div>
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Enter your department"
                  required
                />
              </div>
            )}

            {isSignupMode && selectedRole === 'student' && (
              <div>
                <Label htmlFor="semester">Semester</Label>
                <Input
                  id="semester"
                  type="number"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="Enter current semester"
                  min="1"
                  max="8"
                  required
                />
              </div>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  {isSignupMode ? 'Creating Account...' : 'Signing In...'}
                </>
              ) : (
                <>
                  {isSignupMode ? <UserPlus className="w-4 h-4 mr-2" /> : <LogIn className="w-4 h-4 mr-2" />}
                  {isSignupMode ? 'Create Account' : 'Sign In'}
                </>
              )}
            </Button>
          </form>

          <div className="mt-4 text-center">
            <Button
              variant="link"
              onClick={() => {
                setIsSignupMode(!isSignupMode);
                setError('');
              }}
            >
              {isSignupMode ? 'Already have an account? Sign In' : 'Need an account? Sign Up'}
            </Button>
          </div>

          {!isSignupMode && (
            <div className="mt-6 pt-6 border-t">
              <p className="text-sm text-gray-600 mb-3 text-center">Demo Credentials:</p>
              <div className="grid grid-cols-3 gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => fillDemoCredentials('admin')}
                  className="text-xs"
                >
                  Admin
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => fillDemoCredentials('faculty')}
                  className="text-xs"
                >
                  Faculty
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => fillDemoCredentials('student')}
                  className="text-xs"
                >
                  Student
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}