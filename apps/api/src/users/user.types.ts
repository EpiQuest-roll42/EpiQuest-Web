export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  createdAt: string;
}

export interface NewUser {
  username: string;
  email: string;
  passwordHash: string;
}
