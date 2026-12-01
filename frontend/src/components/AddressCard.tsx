import React from 'react';
import { MapPin, Edit2, Trash2, CheckCircle2 } from 'lucide-react';
import { Address } from '../types';

interface AddressCardProps {
  address: Address;
  selected?: boolean;
  onSelect?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  selectable?: boolean;
}

export const AddressCard: React.FC<AddressCardProps> = ({
  address,
  selected,
  onSelect,
  onEdit,
  onDelete,
  selectable = false,
}) => {
  return (
    <div
      onClick={selectable && onSelect ? onSelect : undefined}
      className={`p-4 rounded-2xl border transition-all duration-200 ${
        selectable ? 'cursor-pointer' : ''
      } ${
        selected
          ? 'border-[#F46A0B] bg-[#FFFDFC] shadow-sm ring-1 ring-[#F46A0B]'
          : 'border-[#EEEEEE] bg-white hover:border-gray-300'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        
        {/* Left: Radio/Pin + Text */}
        <div className="flex items-start gap-3">
          {selectable ? (
            <div className="mt-0.5">
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                  selected ? 'border-[#F46A0B] bg-white' : 'border-gray-300'
                }`}
              >
                {selected && <div className="w-2.5 h-2.5 rounded-full bg-[#F46A0B]" />}
              </div>
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#FFF4ED] flex items-center justify-center text-[#F46A0B] flex-shrink-0 mt-0.5">
              <MapPin className="w-4 h-4 fill-[#F46A0B]" />
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-sm text-[#202020]">{address.addressType}</h4>
              {address.isDefault && (
                <span className="bg-[#EBF8F0] text-[#249B52] font-semibold text-[11px] px-2 py-0.5 rounded-full">
                  Default
                </span>
              )}
            </div>
            <p className="text-xs text-[#777777] mt-1 leading-relaxed">
              {address.formattedAddress}
            </p>
            {address.fullName && (
              <p className="text-xs text-[#777777] mt-0.5">
                {address.fullName} • {address.phone}
              </p>
            )}
          </div>
        </div>

        {/* Right Action Icons (Edit / Delete) */}
        {(onEdit || onDelete) && (
          <div className="flex items-center gap-1 flex-shrink-0">
            {onEdit && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                className="p-1.5 text-gray-500 hover:text-[#F46A0B] hover:bg-[#FFF4ED] rounded-lg transition-colors"
                title="Edit address"
              >
                <Edit2 className="w-4 h-4" />
              </button>
            )}
            {onDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Delete address"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
