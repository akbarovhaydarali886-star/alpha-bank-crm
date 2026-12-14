import React from 'react';
import { AuthGateway } from '../../components/auth/AuthGateway';

export const LoginPage: React.FC = () => <AuthGateway initialMode="login" />;
