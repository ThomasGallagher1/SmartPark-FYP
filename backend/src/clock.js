export function createDemoClock(startMs = Date.now()){
    let offset = startMs - Date.now();
    return{
        now:() => Date.now() + offset,
        set:(ms) => {offset = ms - Date.now();},
    };
}