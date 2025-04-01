/**
* 欧洲订单发放同时，推送邮件信息；
* 订单信息row;一个订单对应一封邮件，系统不会合并到一个邮件里
* @auth hss
*/
common.eu_order_send_email = function ($, row, ownerEmail, workMap) {
        var emailList = common.arrayList();
         //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
         if(common.isNullOrEmptyNew(emailD)){
            throw "Owner对应邮箱不存在, 发放失败!";
         }
         /*出仓、销售并分销
         *港口直发、销售并分销
         *港口直发、销售并直销; 
         *注意：三种发送条件，邮件主题、正文内容、邮件附件保持一致，只是收件人不一样
         */
         var title="EU"+row.channel+":"+row.customer_name+"--"+ row.customer_pi_real+"--"+ row.inco_term+"--"+row.release_count;
      
      //具体内容
      var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
         content += "<h4>Hi,</h4>"
         content += "<h4>It’s the "+row.release_count+" to release goods to --"+row.customer_name+"----PI:"+row.customer_pi_real+"----with "+row.inco_term+" The Commercial Invoice and Packing List are attached. Please check the information, thanks.：</h4>"
         //表单数据，获取订单明细行数据：
         var orderLineList = $.queryService.select("in_order_line").eq("order_id",row.id).findAll();
         content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'>"+
         "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>orderNO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Channel</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Date</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>HQ</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Agent</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Owner</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Stock</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Inter-Company PO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Release Batch</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Batch</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Type</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Power</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>QTY</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Watts</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Location</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Customer</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Customer PI</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Terms</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>TSW SO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Delivery Line Number</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>TAX code</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>TLB_SO</th>"+
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>Number of Releases</th>"+
         "</tr>";
         orderLineList.forEach(function (lin) {
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.order_no +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.channel +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.request_release_date +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ HQ +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.agent_name +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ row.owner +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Stock +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.inter_company_po +"</td>"+
            "<td  style='border:0.5px solid #000000';word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.releases_batch  +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Batch +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Type +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.power +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.qty +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.watts +"</td>"+
            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ lin.location +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Customer +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Customer_PI  +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Terms +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ TSW_SO +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Delivery_Line_Numbe +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ TAX_code  +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ TLB_SO +"</td>"+
            "<td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ Number_of_Releases+"</td>"+
            "</tr>";

         });
         content = content + "</table>"
         content = content + "</body></html>"
         //附件内容TODO
         
            //1、固定1: 欧洲物流组全体
            //2、固定2: Wang_YanJiao TS/SA(王艳姣) <yanjiao.wang@trinasolar.com>; Huang_YaLu TS(黄雅璐) yalu.huang@trinasolar.com;
            if(workMap.get("LOGISTICS_TEAM")!=null){
                 //查询工作组邮箱
                  emailList.add(workMap.get("LOGISTICS_TEAM"));
            }
            //3、TSW Owner的值对应用户邮箱
            emailList.add(ownerEmail);
            //如果是直营的，需要加上：全体欧洲直销运营组
            if(row.channel=="UTILITY" && workMap.get("UTILITY_TEAM")!=null ){
               emailList.add(workMap.get("UTILITY_TEAM"));

            }
            //4、信控财务: 截取订单表头PI值,第一个“”-“”前面的内容
            var result="";
            if(!common.isNullOrEmptyNew(row.customer_pi_real)){
               result =  row.customer_pi_real.split('-');
            }
            if(result=="TSW" && workMap.get("TSW")!=null){
               emailList.add(workMap.get("TSW"));

            }else if(result=="TSP" && workMap.get("TSP")!=null){
               emailList.add(workMap.get("TSP"));

            }else if(result=="TLB" && workMap.get("TLB")!=null){
               emailList.add(workMap.get("TLB"));

            }else if(result=="TIL" && workMap.get("TIL")!=null){
               emailList.add(workMap.get("TIL"));

            }
            //如果没有联系发送失败
            if(emailList.size==0){
                return;
            }
      logger.info("emailList=========="+emailList.size)
      //每个订单发送一次
      messageEmailService.send(title, content, emailList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
       
}


actions.eu_order_send_email_ac = function ($, namespace, request, response) {
   var actionData = request.body;
   var rows = actionData.selectedRows;
   //调用发送邮件
   common.eu_order_send_email($, rows);
   //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}