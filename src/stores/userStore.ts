import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

interface UserState {
  userName: string | null
  partnerId: string | null
  userMobile: string | null
  vehicleNumber: string | null
  isVerificationModalOpen: boolean
  setUser: (name: string, mobile: string) => void
  loginPartner: (partnerId: string) => void
  setVehicleNumber: (vn: string | null) => void
  openVerificationModal: () => void
  closeVerificationModal: () => void
  logout: () => void
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      userName: null,
      partnerId: null,
      userMobile: null,
      vehicleNumber: null,
      isVerificationModalOpen: false,
      setUser: (name, mobile) => set({ userName: name, userMobile: mobile }),
      loginPartner: (partnerId) => set({ partnerId, userName: partnerId }),
      setVehicleNumber: (vn) => set({ vehicleNumber: vn }),
      openVerificationModal: () => set({ isVerificationModalOpen: true }),
      closeVerificationModal: () => set({ isVerificationModalOpen: false }),
      logout: () => set({ userName: null, partnerId: null, userMobile: null, vehicleNumber: null }),
    }),
    {
      name: 'rsp-user',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        userName: state.userName,
        partnerId: state.partnerId,
        userMobile: state.userMobile,
        vehicleNumber: state.vehicleNumber,
      }),
    }
  )
)
