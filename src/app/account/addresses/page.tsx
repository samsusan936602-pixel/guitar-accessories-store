"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { AddressForm } from "@/components/forms/AddressForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoading } from "@/components/ui/LoadingSpinner";
import { showToast } from "@/components/ui/Toast";
import { listAddresses, createAddress, updateAddress, deleteAddress } from "@/lib/client/api";
import type { Address, AddressInput } from "@/lib/client/types";

export default function AddressesPage() {
  const { user, loading: authLoading } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const fetchAddresses = async () => {
    setLoading(true);
    try {
      const res = await listAddresses();
      setAddresses(res.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchAddresses();
  }, [user]);

  if (authLoading || loading) return <PageLoading />;

  if (!user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <p className="text-gray-600">Please sign in to manage your addresses.</p>
      </div>
    );
  }

  const handleCreate = async (data: AddressInput) => {
    await createAddress(data);
    showToast("Address created", "success");
    setShowForm(false);
    fetchAddresses();
  };

  const handleUpdate = async (data: AddressInput) => {
    if (!editingId) return;
    await updateAddress(editingId, data);
    showToast("Address updated", "success");
    setEditingId(null);
    fetchAddresses();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this address?")) return;
    await deleteAddress(id);
    showToast("Address deleted", "success");
    fetchAddresses();
  };

  const editingAddress = editingId ? addresses.find((a) => a.id === editingId) : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex gap-8">
        <Sidebar />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">My Addresses</h1>
            {!showForm && !editingId && (
              <button
                onClick={() => setShowForm(true)}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Add Address
              </button>
            )}
          </div>

          {(showForm || editingId) && (
            <div className="mt-6 max-w-lg rounded-lg border border-gray-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingId ? "Edit Address" : "New Address"}
              </h2>
              <AddressForm
                initial={editingAddress}
                onSubmit={editingId ? handleUpdate : handleCreate}
                submitLabel={editingId ? "Update Address" : "Save Address"}
              />
              <button
                onClick={() => { setShowForm(false); setEditingId(null); }}
                className="mt-2 text-sm text-gray-600 hover:text-gray-900"
              >
                Cancel
              </button>
            </div>
          )}

          {!showForm && !editingId && (
            <div className="mt-6 space-y-4">
              {addresses.length === 0 ? (
                <EmptyState
                  title="No addresses yet"
                  description="Add a shipping address for faster checkout."
                />
              ) : (
                addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-lg border border-gray-200 bg-white p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {addr.label ? `${addr.label}: ` : ""}
                          {addr.recipient}
                          {addr.isDefault && (
                            <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                              Default
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-sm text-gray-600">
                          {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}
                        </p>
                        <p className="text-sm text-gray-600">
                          {addr.city}, {addr.region} {addr.postalCode}
                        </p>
                        <p className="text-sm text-gray-600">{addr.countryCode}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setEditingId(addr.id)}
                          className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(addr.id)}
                          className="text-sm font-medium text-red-600 hover:text-red-800"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
