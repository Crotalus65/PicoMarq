using System;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Principal;
using Microsoft.Win32;

[assembly: AssemblyTitle("PicoMarQ file registration")]
[assembly: AssemblyVersion("1.6.0.0")]
[assembly: AssemblyFileVersion("1.6.0.0")]

namespace PicoMarQ.Windows
{
    internal static class RegisterTool
    {
        [DllImport("shell32.dll")]
        private static extern void SHChangeNotify(int eventId, uint flags, IntPtr first, IntPtr second);

        private static int Main(string[] args)
        {
            try
            {
                if (args.Length != 1) throw new ArgumentException("Open File associations in PicoMarQ Settings.");
                RegistryView view = Environment.Is64BitOperatingSystem ? RegistryView.Registry64 : RegistryView.Registry32;
                using (var hive = RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, view))
                using (WindowsIdentity user = WindowsIdentity.GetCurrent())
                {
                    // Use the same per-user mutex as the standalone 1.x helper.
                    var files = new FileTypes(hive, args[0], @"Global\PicoMarQ.FileTypes." + user.User.Value);
                    if (files.Register()) SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
                }
                return 0;
            }
            catch (Exception error)
            {
                Console.Error.WriteLine(error.Message);
                return 1;
            }
        }
    }
}
