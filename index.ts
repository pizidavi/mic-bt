import './src/locale';
import { registerForegroundService } from './src/services/foregroundService';

registerForegroundService();

// Expo Router register (need to be last)
import 'expo-router/entry';
