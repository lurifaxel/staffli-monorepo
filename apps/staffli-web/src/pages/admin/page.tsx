import {
  RedirectToLogin,
  withAuthInfo,
  WithAuthInfoProps
} from "@propelauth/react"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@staffli/ui/components/tabs"
import OrdersAdminPage from "./orders-admin/orders-admin-page.tsx"
import PreviewsPage from "./previews/previews-page.tsx"
import B2BAdminPage from "./b2b-admin/b2b-admin-page.tsx"

function Page(props: WithAuthInfoProps) {
  const { isLoggedIn } = props

  if (!isLoggedIn) {
    return <RedirectToLogin />
  }

  return (
    <div className="mx-auto px-6 py-6">
      <Tabs defaultValue="b2b">
        <TabsList className="mb-4">
          <TabsTrigger value="b2b">B2B Sales</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="previews">Previews</TabsTrigger>
        </TabsList>

        <TabsContent value="b2b">
          <B2BAdminPage />
        </TabsContent>
        <TabsContent value="orders">
          <OrdersAdminPage />
        </TabsContent>
        <TabsContent value="previews">
          <PreviewsPage />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default withAuthInfo(Page)
