import { useState, useEffect } from 'react';
import { ImageIcon, Loader2 } from 'lucide-react';
import Swal from 'sweetalert2';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../utils/supabase';

export default function AddProduct() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = Boolean(id);

    const [name, setName] = useState('');
    const [price, setPrice] = useState('');
    const [stock, setStock] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [fetchingData, setFetchingData] = useState(isEdit);

    useEffect(() => {
        if (isEdit) {
            const fetchProduct = async () => {
                const { data, error: fetchError } = await supabase
                    .from('products')
                    .select('*')
                    .eq('id', id)
                    .single();

                if (fetchError) {
                    console.error(fetchError.message);
                }

                if (data) {
                    setName(data.name);
                    setPrice(data.price.toString());
                    setStock(data.stock_quantity.toString());
                    setImagePreview(data.image_url);
                }

                setFetchingData(false);
            };

            fetchProduct();
        }
    }, [id, isEdit]);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const uploadImage = async (file: File) => {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
            .from('product-images')
            .upload(fileName, file, {
                cacheControl: '3600',
                upsert: true
            });

        if (uploadError) {
            throw new Error(uploadError.message);
        }

        return fileName;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const { data: { user } } = await supabase.auth.getUser();

            if (!user) {
                throw new Error("يجب تسجيل الدخول أولاً");
            }

            let finalImageUrl = imagePreview;

            if (imageFile) {
                finalImageUrl = await uploadImage(imageFile);
            }

            const productData = {
                name,
                price: parseFloat(price),
                stock_quantity: parseInt(stock),
                image_url: finalImageUrl,
                supplier_id: user.id
            };

            let error;

            if (isEdit) {
                const { error: updateError } = await supabase
                    .from('products')
                    .update(productData)
                    .eq('id', id);

                error = updateError;
            } else {
                const { error: insertError } = await supabase
                    .from('products')
                    .insert([productData]);

                error = insertError;
            }

            if (error) throw error;

            Swal.fire({
                icon: 'success',
                title: isEdit ? 'تم التحديث!' : 'تمت الإضافة!',
                background: '#0d0d0d',
                color: '#fff',
                confirmButtonColor: '#dc2626',
            }).then(() => navigate('/ProductsList'));

        } catch (error: any) {
            console.error(error.message);
            Swal.fire('خطأ', error.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    if (fetchingData) {
        return (
            <div className="min-h-screen bg-[#050505] flex items-center justify-center text-red-600 font-mono">
                <Loader2 className="animate-spin mr-2" /> LOADING_PRODUCT_DATA...
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#050505] p-6 text-slate-200" dir="rtl">
            <div className="max-w-2xl mx-auto">
                <h1 className="text-3xl font-black text-white mb-8 italic">
                    {isEdit ? 'تعديل' : 'إضافة'} <span className="text-red-600">المنتج</span>
                </h1>

                <form onSubmit={handleSubmit} className="bg-[#0d0d0d] border border-slate-900 p-8 rounded-sm space-y-6 shadow-2xl">

                    {/* صورة */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">
                            صورة المنتج
                        </label>

                        <div className="border-2 border-dashed border-slate-900 rounded-sm p-4 text-center cursor-pointer relative">
                            {imagePreview ? (
                                <img
                                    src={imagePreview}
                                    className="max-h-40 mx-auto rounded-sm"
                                />
                            ) : (
                                <div className="py-8 flex flex-col items-center">
                                    <ImageIcon className="text-slate-800 size-12 mb-2" />
                                    <p className="text-xs text-slate-600">UPLOAD_IMAGE</p>
                                </div>
                            )}

                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleImageChange}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                        </div>
                    </div>

                    {/* الاسم */}
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="اسم المنتج"
                        className="w-full bg-black border p-4"
                        required
                    />

                    {/* السعر + المخزون */}
                    <div className="grid grid-cols-2 gap-4">
                        <input
                            type="number"
                            value={price}
                            onChange={(e) => setPrice(e.target.value)}
                            placeholder="السعر"
                            className="w-full bg-black border p-4"
                            required
                        />

                        <input
                            type="number"
                            value={stock}
                            onChange={(e) => setStock(e.target.value)}
                            placeholder="المخزون"
                            className="w-full bg-black border p-4"
                            required
                        />
                    </div>

                    {/* زر */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-red-700 text-white p-4 font-bold"
                    >
                        {loading ? 'جاري المعالجة...' : isEdit ? 'تحديث' : 'إضافة'}
                    </button>
                </form>
            </div>
        </div>
    );
}