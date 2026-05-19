import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../utils/supabase';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import {
    Download,
    ArrowRight,
    Package,
    Truck,
    Clock,
    MapPin,
    RefreshCw,
    BrainCircuit
} from 'lucide-react';

const SupplierOrders = () => {
    const [orders, setOrders] = useState<any[]>([]);
    const [onlineDrivers, setOnlineDrivers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // ❌ كان error TS6133 (غير مستخدم) → نحذفه نهائيًا
    const navigate = useNavigate();

    useEffect(() => {
        checkUserAndFetchOrders();
    }, []);

    const checkUserAndFetchOrders = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) { navigate('/login'); return; }

            const { data: profile } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single();

            if (profile?.role !== 'supplier') {
                Swal.fire({
                    title: 'وصول ممنوع',
                    text: 'للموردين فقط!',
                    icon: 'error',
                    background: '#0d0d0d',
                    color: '#fff'
                });
                navigate('/');
                return;
            }

            await fetchOnlineDrivers();
            await fetchOrders();

        } catch (error) {
            console.error(error);
            setLoading(false);
        }
    };

    const fetchOnlineDrivers = async () => {
        const { data } = await supabase
            .from('profiles')
            .select('id, full_name')
            .eq('role', 'delivery')
            .eq('is_online', true);

        setOnlineDrivers(data || []);
    };

    const getRetailerInsight = (retailerId: string) => {
        const retailerOrders = orders.filter(o => o.retailer_id === retailerId);

        if (retailerOrders.length < 2) {
            return {
                text: "جاري مراقبة نمط التاجر",
                color: "text-blue-400",
                icon: true,
                urgent: false
            };
        }

        const sorted = [...retailerOrders].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        const lastOrder = new Date(sorted[0].created_at).getTime();
        const prevOrder = new Date(sorted[1].created_at).getTime();

        const avgGap = Math.max(1, Math.floor((lastOrder - prevOrder) / (1000 * 60 * 60 * 24)));
        const daysSinceLast = Math.floor((Date.now() - lastOrder) / (1000 * 60 * 60 * 24));

        if (daysSinceLast > avgGap) {
            return {
                text: `متأخر ${daysSinceLast - avgGap} يوم`,
                color: 'text-red-500',
                icon: true,
                urgent: true
            };
        }

        return {
            text: `بعد ${avgGap - daysSinceLast} يوم`,
            color: 'text-emerald-500',
            icon: true,
            urgent: false
        };
    };

    const fetchOrders = async () => {
        try {
            setLoading(true);

            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: ordersData, error } = await supabase
                .from('orders')
                .select(`
                    id, total_price, status, created_at,
                    latitude, longitude, address_note, retailer_id,
                    profiles!retailer_id ( full_name )
                `)
                .eq('supplier_id', user.id)
                .order('created_at', { ascending: false });

            if (error) throw error;

            setOrders(ordersData || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const exportToExcel = () => {
        const data = orders.map(order => ({
            "اسم التاجر": order.profiles?.full_name || 'غير معروف',
            "رقم الطلب": String(order.id).slice(0, 5),
            "التاريخ": new Date(order.created_at).toLocaleDateString('ar-YE'),
            "إجمالي": order.total_price,
            "الحالة": order.status
        }));

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Orders");
        XLSX.writeFile(wb, "orders.xlsx");
    };

    const handleAssignOrder = async (orderId: string, driverId: string) => {
        if (!driverId) return;

        const { error } = await supabase
            .from('orders')
            .update({
                driver_id: driverId,
                status: 'assigned'
            })
            .eq('id', orderId);

        if (error) {
            Swal.fire('خطأ', error.message, 'error');
            return;
        }

        Swal.fire({
            title: 'تم التعيين',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
        });

        await fetchOrders();
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white">
                Loading...
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#050505] text-white p-6" dir="rtl">
            <div className="max-w-6xl mx-auto">
                <h1 className="text-2xl font-bold mb-6">طلبات المورد</h1>

                {orders.map(order => (
                    <div key={order.id} className="border p-4 mb-4">
                        <p>التاجر: {order.profiles?.full_name}</p>
                        <p>المبلغ: {order.total_price}</p>

                        <select onChange={(e) => handleAssignOrder(order.id, e.target.value)}>
                            <option value="">اختر مندوب</option>
                            {onlineDrivers.map(d => (
                                <option key={d.id} value={d.id}>
                                    {d.full_name}
                                </option>
                            ))}
                        </select>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default SupplierOrders;