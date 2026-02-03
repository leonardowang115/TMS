$(function(){

    console.log('============loading==================')
    $.ajax({
        type: "GET",
        url: "/handler/app/getAnnualKanbanData",
        success: function(data){
            var status = data.status;
            console.log('status======',status)
            var msg = data.msg;
            console.log('msg======',msg)
            if (status == '0' || status == 0) {
                var data1 = data.data1;
                var data2 = data.data2;


                //中间标题区域赋值
                console.log('data1======',data1)
                document.getElementById("count").innerHTML = data1[0].count;
                console.log('count======',count)

            }else {
                console.error('error', msg);
                alert(msg);
            }
        }
    })

})
