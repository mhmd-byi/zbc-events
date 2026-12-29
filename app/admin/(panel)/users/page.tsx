import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { permissions } from "@/lib/permissions";
import { listManageableUsers } from "@/lib/users";
import { Loading, TableSkeleton } from "@/components/skeletons";

export default function UsersPage() {
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-large-title">Users</h1>
        <Link href="/admin/users/new" className={buttonVariants()}>
          New user
        </Link>
      </div>
      <Suspense fallback={
          <Loading label="Loading users">
            <TableSkeleton rows={4} columns={3} />
          </Loading>
        }>
        <UserList />
      </Suspense>
    </>
  );
}

async function UserList() {
  const users = await listManageableUsers();
  if (users.length === 0) {
    return <p className="text-muted-foreground">No users to show.</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Can do</TableHead>
          <TableHead>Events</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => (
          <TableRow key={user.id}>
            <TableCell>
              <Link
                href={`/admin/users/${user.id}`}
                className="font-medium text-primary hover:underline"
              >
                {user.name}
              </Link>
              <p className="text-muted-foreground">{user.email}</p>
            </TableCell>
            <TableCell className="whitespace-normal">
              {permissions
                .filter((p) => user.permissions.includes(p.id))
                .map((p) => p.label)
                .join(", ") || "Nothing yet"}
            </TableCell>
            <TableCell>
              {user.allEvents ? "All" : `${user.eventIds.length} chosen`}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
