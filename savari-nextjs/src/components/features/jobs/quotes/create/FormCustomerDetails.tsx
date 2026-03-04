import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage
} from "~/components/ui/form";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select";
const source = [
    { value: "Telephone", label: "telephone" },
    { value: "News", label: "news" },
    { value: "TV", label: "tv" },
]

import { useState } from "react";
import { CustomerCombobox } from "~/components/features/customer/shared/CustomerComboBox";
import PageHeading from "~/components/ui/PageHeading";
import { Input } from "~/components/ui/input";

export default function FormCustomerDetails({ form }: { form: any }) {
    const [test, setTest] = useState('')
    return (
        <div className="bg-white p-4 rounded-xl">
            <PageHeading heading="Customer Details" />

            <section className="mt-10">
                <article className="grid grid-cols-2 gap-5 mb-5">
                    <div className="grid">
                        <FormField
                            name="customerId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Select Customer</FormLabel>
                                    <FormControl>
                                        <CustomerCombobox {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <div>
                        <FormField
                            name="source"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Source</FormLabel>
                                    <FormControl>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Select Source" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {source.map((item) =>
                                                    <>
                                                        <SelectItem key={item.label} value={item.value}>{item.label}</SelectItem>
                                                    </>
                                                )}
                                            </SelectContent>
                                        </Select>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </article>
                <article className="grid md:grid-cols-2 gap-5">
                    <div>
                        <FormField
                            name="customerReference"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Customer Reference</FormLabel>
                                    <FormControl>
                                        <Input {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </article>
            </section>

        </div >
    );
}