export interface AuthUser {
    userId: string;
    username: string;
    email: string;
}

export interface SignupInput {
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
}

export interface LoginInput {
    email: string;
    password: string;
}