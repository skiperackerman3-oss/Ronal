import React from 'react';
import {
  Users,
  Calendar,
  Trophy,
  Shield,
  ArrowLeftRight,
  Wallet,
  Dumbbell,
  Building2,
  Sprout,
  BarChart3,
  Scroll,
  Award,
  Newspaper,
  Play,
  Folder,
  Settings,
  Info,
  ChevronRight,
  ChevronLeft,
  Search,
  Bell,
  SlidersHorizontal,
  DollarSign,
  UserPlus,
  Compass,
  FileText,
  Clock,
  TrendingUp,
  Activity,
  CheckCircle,
  XCircle,
  HelpCircle,
  CircleDot,
  FastForward,
  Sparkles
} from 'lucide-react';

interface IconHelperProps {
  name: string;
  className?: string;
}

export const IconHelper: React.FC<IconHelperProps> = ({ name, className = 'w-5 h-5' }) => {
  switch (name) {
    case 'Users':
      return <Users className={className} />;
    case 'Calendar':
      return <Calendar className={className} />;
    case 'Trophy':
      return <Trophy className={className} />;
    case 'Shield':
      return <Shield className={className} />;
    case 'ArrowLeftRight':
    case 'Transfer':
      return <ArrowLeftRight className={className} />;
    case 'Wallet':
    case 'Landmark':
      return <Wallet className={className} />;
    case 'Dumbbell':
      return <Dumbbell className={className} />;
    case 'Building2':
    case 'Stadium':
      return <Building2 className={className} />;
    case 'Sprout':
      return <Sprout className={className} />;
    case 'BarChart3':
      return <BarChart3 className={className} />;
    case 'Scroll':
      return <Scroll className={className} />;
    case 'Award':
      return <Award className={className} />;
    case 'Newspaper':
      return <Newspaper className={className} />;
    case 'Play':
      return <Play className={className} />;
    case 'Folder':
      return <Folder className={className} />;
    case 'Settings':
      return <Settings className={className} />;
    case 'Info':
      return <Info className={className} />;
    case 'ChevronRight':
      return <ChevronRight className={className} />;
    case 'ChevronLeft':
      return <ChevronLeft className={className} />;
    case 'Search':
      return <Search className={className} />;
    case 'Bell':
      return <Bell className={className} />;
    case 'SlidersHorizontal':
      return <SlidersHorizontal className={className} />;
    case 'DollarSign':
      return <DollarSign className={className} />;
    case 'UserPlus':
      return <UserPlus className={className} />;
    case 'Compass':
      return <Compass className={className} />;
    case 'FileText':
      return <FileText className={className} />;
    case 'Clock':
      return <Clock className={className} />;
    case 'TrendingUp':
      return <TrendingUp className={className} />;
    case 'Activity':
      return <Activity className={className} />;
    case 'FastForward':
      return <FastForward className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    default:
      return <CircleDot className={className} />;
  }
};
