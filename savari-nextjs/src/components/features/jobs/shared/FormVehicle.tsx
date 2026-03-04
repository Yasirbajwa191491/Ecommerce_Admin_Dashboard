import { Bold, Italic, Underline } from "lucide-react";
import PageHeading from "~/components/ui/PageHeading";
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage
} from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle.group";
import { DriversSelectionNumberConstant, PersonalAssistantASelectionNumberConstant } from "~/constants/jobs";


const source = [
    { value: "Telephone", label: "telephone" },
    { value: "News", label: "news" },
    { value: "TV", label: "tv" },
]

const vehicleTypes = [
    { value: "Telephone", label: "telephone" },
    { value: "News", label: "news" },
    { value: "TV", label: "tv" },
]

const vehicleClasses = [
    { value: "Telephone", label: "telephone" },
    { value: "News", label: "news" },
    { value: "TV", label: "tv" },
]

const luggageTypes = [
    { value: "Telephone", label: "telephone" },
    { value: "News", label: "news" },
    { value: "TV", label: "tv" },
]

export default function FormVehicle() {
    return (
        <>
            <PageHeading heading="Form Vehicle" />
            <section>
                <article className="grid grid-cols-3 gap-5 mb-5">
                    <FormField
                        name="vehicleType"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Vehicle Type</FormLabel>
                                <FormControl>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Select a vehicle type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {vehicleTypes.map((item, i) =>
                                                <SelectItem key={i} value={item.value}>{item.label}</SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        name="vehicleClass"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Vehicle Class</FormLabel>
                                <FormControl>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Select a vehicle class" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {vehicleClasses.map((item, i) =>
                                                <SelectItem key={i} value={item.value}>{item.label}</SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        name="passengers"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Passengers</FormLabel>
                                <FormControl>
                                    <Input {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </article>
                <article className="grid grid-cols-2 gap-5">

                    <FormField
                        name="NumberOfdrivers"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Drivers</FormLabel>
                                <FormControl>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Select Drivers" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {DriversSelectionNumberConstant.map((item, i) =>
                                                <SelectItem key={i} value={item.value}>{item.label}</SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        name="NumberOfPersonalAssistant"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>PA</FormLabel>
                                <FormControl>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Select PA" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {PersonalAssistantASelectionNumberConstant.map((item, i) =>
                                                <SelectItem key={i} value={item.value}>{item.label}</SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </article>
                <hr className="my-10" />

                <article>

                    <ToggleGroup className="mb-4" type="multiple" variant="outline">
                        <ToggleGroupItem value="bold" aria-label="Toggle bold">
                            <Bold className="h-4 w-4" />
                        </ToggleGroupItem>
                        <ToggleGroupItem value="italic" aria-label="Toggle italic">
                            <Italic className="h-4 w-4" />
                        </ToggleGroupItem>
                        <ToggleGroupItem value="strikethrough" aria-label="Toggle strikethrough">
                            <Underline className="h-4 w-4" />
                        </ToggleGroupItem>
                    </ToggleGroup>

                    <div className="grid grid-cols-3">

                        <FormField
                            name="luggage"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Luggage</FormLabel>
                                    <FormControl>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Select Source" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {luggageTypes.map((item, i) =>
                                                    <SelectItem key={i} value={item.value}>{item.label}</SelectItem>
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

                <p className="text-base font-medium mt-10 mb-5">Pricing</p>

                <article className="grid grid-cols-2 mb-4 gap-5">
                    <FormField
                        name="vehiclePrice"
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
                    <FormField
                        name="vat"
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

                </article>
                <article className="grid grid-cols-3  gap-5">
                    <FormField
                        name="totalPrice"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Customer Reference</FormLabel>
                                <FormControl>
                                    <Input disabled {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </article>
            </section>
        </>
    )
}