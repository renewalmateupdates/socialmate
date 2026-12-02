import SignupSkeleton from './SignupSkeleton'

// Route-transition skeleton: shown while /signup loads on a client navigation.
// The page itself uses the same one as its Suspense fallback (see SignupSkeleton).
export default function SignupLoading() {
  return <SignupSkeleton />
}
