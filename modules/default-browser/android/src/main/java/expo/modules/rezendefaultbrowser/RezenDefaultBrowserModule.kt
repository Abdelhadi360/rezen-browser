
package expo.modules.rezendefaultbrowser

import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private class BrowserRoleRequestContract :
  AppContextActivityResultContract<String, Boolean> {

  override fun createIntent(context: Context, input: String): Intent {
    val roleManager = context.getSystemService(RoleManager::class.java)
    return roleManager.createRequestRoleIntent(RoleManager.ROLE_BROWSER)
  }

  override fun parseResult(
    input: String,
    resultCode: Int,
    intent: Intent?
  ): Boolean {
    return resultCode == Activity.RESULT_OK
  }
}

class RezenDefaultBrowserModule : Module() {

  private lateinit var roleRequestLauncher:
    AppContextActivityResultLauncher<String, Boolean>

  override fun definition() = ModuleDefinition {

    Name("RezenDefaultBrowser")

    RegisterActivityContracts {
      roleRequestLauncher =
        registerForActivityResult(BrowserRoleRequestContract())
    }

    AsyncFunction("isDefaultBrowser") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        return@AsyncFunction false
      }

      val roleManager =
        appContext.applicationContext.getSystemService(RoleManager::class.java)

      roleManager?.isRoleHeld(RoleManager.ROLE_BROWSER) == true
    }

    AsyncFunction("requestDefaultBrowser") Coroutine { ->

      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        return@Coroutine false
      }

      val roleManager =
        appContext.applicationContext.getSystemService(RoleManager::class.java)
          ?: return@Coroutine false

      if (!roleManager.isRoleAvailable(RoleManager.ROLE_BROWSER)) {
        return@Coroutine false
      }

      // Launch the Android default browser selection screen.
      // This suspends until the user completes the request.
      roleRequestLauncher.launch("")

      // Check the actual role state after the user returns.
      return@Coroutine roleManager.isRoleHeld(RoleManager.ROLE_BROWSER)
    }
  }
}
