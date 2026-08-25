export interface AuthenticatedUser {
  username: string;
  displayName: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}
