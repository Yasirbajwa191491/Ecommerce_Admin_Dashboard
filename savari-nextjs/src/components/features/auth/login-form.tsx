"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { Button } from "~/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "~/components/ui/form"
import { Input } from "~/components/ui/input"
import { cn } from "~/lib/utils"
import { getInvitation } from "~/server/invitations"
import { SignIn } from "~/server/users"

import { Loader2 } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { z } from "zod"
import { usePrefetchOperators } from "~/hooks/queries/use-auth"

const formSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  invite_token: z.string().optional(),
})

export function LoginForm({
  className,
  invite_token,
  ...props
}: React.ComponentProps<"div"> & { invite_token?: string }) {
  const [isLoading, setIsLoading] = useState(false)
  const [isFetchingInvite, setIsFetchingInvite] = useState(false)
  const [isPrefetching, setIsPrefetching] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams();
  const inviteToken = invite_token ?? searchParams.get('invite_token')

  // Prefetch utilities
  const { prefetchUserWithOperators } = usePrefetchOperators()

  // 1. Define your form.
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: ""
    },
  });

  // 2. Define a submit handler with prefetching.
  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true)
    setIsPrefetching(true)

    try {
      // Start prefetching operators in parallel with signin (non-blocking)
      const prefetchPromise = prefetchUserWithOperators()

      // Sign in user
      const { success, message } = await SignIn(values.email, values.password)

      if (success) {
        toast.success(message, {
          duration: 2000,
        })

        // Always redirect after successful login, don't wait for prefetch
        if (inviteToken) {
          router.push(`/accept-invitation?token=${inviteToken}`);
        } else {
          router.push("/tms/dashboard");
        }

        // Let prefetch complete in background (don't await)
        prefetchPromise.catch(() => {
        });
      } else {
        toast.error(message)
      }
    } catch (error) {
      toast.error("Login failed. Please try again.")
    } finally {
      setIsLoading(false)
      setIsPrefetching(false)
    }
  }


  // Fetch invitation details when token is present
  useEffect(() => {
    if (inviteToken) {
      const fetchInvitation = async () => {
        setIsFetchingInvite(true)
        try {
          const invitation = await getInvitation(inviteToken)
          if (invitation?.email) {
            form.setValue('email', invitation.email)
          }
        } catch {
          toast.error("Failed to load invitation details")
        } finally {
          setIsFetchingInvite(false)
        }
      }
      void fetchInvitation()
    }
  }, [inviteToken, form])

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>
            Login with your Apple or Google account
          </CardDescription>
        </CardHeader>
        <CardContent>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <div className="grid gap-6">
                <div className="flex flex-col gap-4">
                  <Button variant="outline" className="w-full">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                      <path
                        d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zM24 11.4H12.6V0H24v11.4z"
                        fill="currentColor"
                      />
                    </svg>
                    Login with Microsoft
                  </Button>
                  <Button variant="outline" className="w-full">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                      <path
                        d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                        fill="currentColor"
                      />
                    </svg>
                    Login with Google
                  </Button>
                </div>
                <div className="after:border-border relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t">
                  <span className="bg-card text-muted-foreground relative z-10 px-2">
                    Or continue with
                  </span>
                </div>
                <div className="grid gap-6">
                  <div className="grid gap-3">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="name@work-email.com"
                              {...field}
                              disabled={!!inviteToken || isFetchingInvite}
                              readOnly={!!inviteToken}
                              className={inviteToken ? "bg-muted" : ""}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid gap-3">
                    <div className="flex items-center">
                      <FormLabel htmlFor="password">Password</FormLabel>
                      <Link
                        href="/forgot-password"
                        className="ml-auto text-sm underline-offset-4 hover:underline"
                      >
                        Forgot your password?
                      </Link>
                    </div>
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input
                              id="password"
                              type="password"
                              placeholder="********"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isLoading || isFetchingInvite}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {isPrefetching ? "Signing in & Loading..." : "Signing in..."}
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </Button>
                </div>
                <div className="text-center text-sm">
                  Don&apos;t have an account?{" "}
                  <Link
                    href={inviteToken ? `/signup?invite_token=${inviteToken}` : "/signup"}
                    className="underline underline-offset-4"
                  >
                    Sign up
                  </Link>
                </div>
              </div>
            </form>
          </Form>
          {isPrefetching && (
            <div className="mt-4 text-center text-xs text-muted-foreground">
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-3 w-3 animate-spin" />
                Preparing dashboard...
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <div className="text-muted-foreground *:[a]:hover:text-primary text-center text-xs text-balance *:[a]:underline *:[a]:underline-offset-4">
        By clicking continue, you agree to our <a href="#">Terms of Service</a>{" "}
        and <a href="#">Privacy Policy</a>.
      </div>
    </div>
  )
}
